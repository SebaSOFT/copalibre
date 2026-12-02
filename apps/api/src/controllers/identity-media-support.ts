import { ApiQuery } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import type { Kysely } from 'kysely';
import sharp from 'sharp';
import {
  EMBLEM_RENDITION_CONTENT_TYPE,
  EMBLEM_RENDITION_WIDTHS,
  derivedObjectKeys,
  emblemRenditionKey,
  hasEmblemRenditions,
  isEmblemRenditionWidth,
  renderEmblemRendition,
  type EmblemRenditionWidth,
  type ObjectStorageAdapter,
} from '@copalibre/object-storage';
import type { Tournament } from '@copalibre/domain';
import {
  ObjectMetadataRepository,
  OrganizationRepository,
  TournamentRepository,
  withTransaction,
  type Database,
  type ObjectMetadata,
  type UnitOfWork,
} from '@copalibre/persistence';
import type { RequestWithSubject } from '../auth/request-context.js';
import { UploadImageRequest } from '../dto/identity-media.dto.js';
import { BadRequestException, NotFoundException } from '../http/error-contract.js';
import { imageContentType, safeObjectName } from '../http/upload-names.js';
import { enforcePolicy } from '../policy/resource-policy.js';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const REQUIRED_IMAGE_WIDTH = 410;
const REQUIRED_IMAGE_HEIGHT = 512;
const DIMENSION_TOLERANCE = 0.01;
const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';

export async function resolveAdminOrganization(
  db: Kysely<Database>,
  organizationAlias: string,
  request: RequestWithSubject,
): Promise<string> {
  const organization = await new OrganizationRepository(db).findByAlias(organizationAlias);
  if (!organization) {
    throw new NotFoundException(`No organization with alias "${organizationAlias}"`, {
      errorCode: 'identity-media-not-found',
    });
  }
  enforcePolicy({
    plane: 'admin-control',
    subject: request.subject,
    resource: { organizationId: organization.organizationId },
  });
  return organization.organizationId;
}

export async function resolveTournament(
  db: Kysely<Database>,
  organizationId: string,
  organizationAlias: string,
  tournamentAlias: string,
): Promise<Tournament | undefined> {
  const repo = new TournamentRepository(db);
  const byScoped = await repo.findByScopedAlias(organizationAlias, tournamentAlias);
  if (byScoped && byScoped.organizationId === organizationId) return byScoped;
  const byId = await repo.findById(tournamentAlias);
  if (byId && byId.organizationId === organizationId) return byId;
  return undefined;
}

/** Verifies that `personId` participates in `tournamentId` via a team entrant or individual entry. */
export async function isPersonInTournament(
  db: Kysely<Database>,
  tournamentId: string,
  personId: string,
): Promise<boolean> {
  const teamEntry = await db
    .selectFrom('players')
    .innerJoin('teams', 'teams.team_id', 'players.team_id')
    .innerJoin('entrants', 'entrants.team_id', 'teams.team_id')
    .select('entrants.entrant_id')
    .where('players.person_id', '=', personId)
    .where('entrants.tournament_id', '=', tournamentId)
    .limit(1)
    .executeTakeFirst();
  if (teamEntry) return true;

  const individualEntry = await db
    .selectFrom('entrants')
    .select('entrants.entrant_id')
    .where('entrants.person_id', '=', personId)
    .where('entrants.tournament_id', '=', tournamentId)
    .limit(1)
    .executeTakeFirst();
  return individualEntry !== undefined;
}

export function actorOf(request: RequestWithSubject): string {
  return `user:${request.subject?.subjectId ?? 'unknown'}`;
}

function withinTolerance(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) <= expected * DIMENSION_TOLERANCE;
}

/**
 * Decodes an uploaded image and checks its size and dimensions. Its type comes
 * from the decoded format, not from the request: a PNG declared as text/html
 * is stored and served as image/png, and a format uploads do not accept
 * (TIFF, PDF) is refused.
 */
export async function decodeImage(
  upload: UploadImageRequest,
): Promise<{ readonly bytes: Buffer; readonly contentType: string; readonly name: string }> {
  const name = safeObjectName(upload.filename);
  const bytes = Buffer.from(upload.contentBase64, 'base64');
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
    throw new BadRequestException(
      `Image "${name}" is not a valid size (0 < bytes <= ${MAX_IMAGE_BYTES})`,
      { errorCode: 'identity-media-bad-request' },
    );
  }

  const metadata = await sharp(bytes)
    .metadata()
    .catch(() => ({ width: undefined, height: undefined, format: undefined }));
  const { width, height } = metadata;
  const contentType = imageContentType(metadata.format);
  if (contentType === undefined) {
    throw new BadRequestException(
      `Image "${name}" is not an SVG, PNG, JPEG, WebP, GIF or AVIF image`,
      {
        errorCode: 'identity-media-bad-request',
      },
    );
  }
  if (
    width === undefined ||
    height === undefined ||
    !withinTolerance(width, REQUIRED_IMAGE_WIDTH) ||
    !withinTolerance(height, REQUIRED_IMAGE_HEIGHT)
  ) {
    throw new BadRequestException(
      `Image "${name}" must be ${REQUIRED_IMAGE_WIDTH}×${REQUIRED_IMAGE_HEIGHT} ` +
        `(within ${DIMENSION_TOLERANCE * 100}% tolerance); received ${width ?? '?'}×${height ?? '?'}`,
      { errorCode: 'identity-media-bad-request' },
    );
  }
  return { bytes, contentType, name };
}

/** Declares the optional rendition width on an emblem route in the OpenAPI document. */
export function EmblemWidthQuery(): MethodDecorator {
  return ApiQuery({
    name: 'width',
    required: false,
    enum: [...EMBLEM_RENDITION_WIDTHS],
    description:
      'Serve a WebP rendition of this width instead of the stored original. ' +
      'SVG and GIF emblems are always served as stored.',
  });
}

/** `undefined` asks for the original; any value outside the fixed list is refused before anything is read or stored. */
export function parseEmblemWidth(width: string | undefined): EmblemRenditionWidth | undefined {
  if (width === undefined) return undefined;
  const parsed = /^\d+$/.test(width) ? Number(width) : Number.NaN;
  if (!isEmblemRenditionWidth(parsed)) {
    throw new BadRequestException(
      `Emblem width must be one of ${EMBLEM_RENDITION_WIDTHS.join(', ')}; received "${width}"`,
      { errorCode: 'identity-media-bad-request' },
    );
  }
  return parsed;
}

/**
 * Resolves an already-owned `ObjectMetadata` id to its metadata, answering
 * `pending` (202, no body, matching how a freshly-uploaded row sits until
 * `objectProcessingHandler` picks it up) and `failed` (404) itself.
 */
async function passedObject(
  db: Kysely<Database>,
  objectId: string,
  reply: FastifyReply,
): Promise<ObjectMetadata | undefined> {
  const metadata: ObjectMetadata | undefined = await new ObjectMetadataRepository(db).findById(
    objectId,
  );
  if (!metadata)
    throw new NotFoundException('No such stored object', { errorCode: 'identity-media-not-found' });
  if (metadata.status === 'failed')
    throw new NotFoundException('Object failed validation', {
      errorCode: 'identity-media-not-found',
    });
  if (metadata.status === 'pending') {
    reply.status(202);
    return undefined;
  }
  return metadata;
}

/** `passed` objects stream through the adapter with a long-lived cache header. */
export async function streamStoredObject(
  db: Kysely<Database>,
  storage: ObjectStorageAdapter,
  objectId: string,
  reply: FastifyReply,
): Promise<Buffer | undefined> {
  const metadata = await passedObject(db, objectId, reply);
  return metadata ? sendOriginal(storage, metadata, reply) : undefined;
}

async function sendOriginal(
  storage: ObjectStorageAdapter,
  metadata: ObjectMetadata,
  reply: FastifyReply,
): Promise<Buffer> {
  const stored = await storage.get({ key: metadata.storageKey });
  reply.header('Content-Type', stored.contentType ?? metadata.contentType);
  reply.header('Cache-Control', IMMUTABLE_CACHE);
  return Buffer.from(stored.body);
}

/**
 * An emblem at the asked width. The original stays the only source of truth:
 * a rendition is read from storage when the worker (or an earlier request)
 * made it, and otherwise rendered once from the original, stored and served.
 * The work is bounded by the fixed widths and the fixed upload size.
 */
export async function streamEmblem(
  db: Kysely<Database>,
  storage: ObjectStorageAdapter,
  objectId: string,
  width: EmblemRenditionWidth | undefined,
  reply: FastifyReply,
): Promise<Buffer | undefined> {
  const metadata = await passedObject(db, objectId, reply);
  if (!metadata) return undefined;
  if (width === undefined || !hasEmblemRenditions(metadata.contentType)) {
    return sendOriginal(storage, metadata, reply);
  }

  const key = emblemRenditionKey(metadata.storageKey, width);
  const body = await storage.get({ key }).then(
    (stored) => Buffer.from(stored.body),
    async () => {
      const original = await storage.get({ key: metadata.storageKey });
      const rendition = await renderEmblemRendition(original.body, width);
      // Two first requests may both render; they write the same bytes to the same key.
      await storage.put(key, rendition, EMBLEM_RENDITION_CONTENT_TYPE);
      return rendition;
    },
  );
  reply.header('Content-Type', EMBLEM_RENDITION_CONTENT_TYPE);
  reply.header('Cache-Control', IMMUTABLE_CACHE);
  return body;
}

export async function deleteStoredObjectWithRenditions(
  storage: ObjectStorageAdapter,
  storageKey: string,
): Promise<void> {
  await Promise.all(
    [storageKey, ...derivedObjectKeys(storageKey)].map((key) =>
      storage.delete({ key }).catch(() => undefined),
    ),
  );
}

/**
 * Persists an uploaded object's metadata and links it to its owner inside one
 * transaction. Compensates by deleting the uploaded blob if persistence fails,
 * and deletes any superseded object and its renditions post-commit.
 */
export async function persistUploadWithRollback(
  db: Kysely<Database>,
  storage: ObjectStorageAdapter,
  input: {
    readonly organizationId: string;
    readonly storageKey: string;
    readonly contentType: string;
    readonly sizeBytes: number;
    readonly actor: string;
    readonly previousObjectId?: string;
  },
  linkToOwner: (uow: UnitOfWork, objectId: string) => Promise<void>,
): Promise<string> {
  let supersededStorageKey: string | undefined;
  let objectId: string;
  try {
    objectId = await withTransaction(db, async (uow) => {
      const metadataRepo = new ObjectMetadataRepository(db);
      const objectMetadata = await metadataRepo.save(uow, {
        organizationId: input.organizationId,
        profile: storage.profile,
        storageKey: input.storageKey,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
        uploadedBy: input.actor,
      });
      await linkToOwner(uow, objectMetadata.objectId);
      if (input.previousObjectId) {
        const previous = await metadataRepo.findById(input.previousObjectId);
        if (previous) {
          const deleted = await metadataRepo.delete(uow, input.previousObjectId, {
            organizationId: input.organizationId,
            actor: input.actor,
            authorizationContext: 'copalibre.control',
          });
          supersededStorageKey = deleted.storageKey;
        }
      }
      return objectMetadata.objectId;
    });
  } catch (error) {
    await storage.delete({ key: input.storageKey }).catch(() => undefined);
    throw error;
  }

  if (supersededStorageKey) {
    await deleteStoredObjectWithRenditions(storage, supersededStorageKey);
  }
  return objectId;
}
