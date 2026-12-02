import { vi } from 'vitest';
import { Module, type INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApiValidationPipe } from '../http/validation.js';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrincipalThrottlerGuard } from '../auth/principal-throttler.guard.js';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createObjectStorageAdapter,
  emblemRenditionKey,
  type ObjectReference,
  type ObjectStorageAdapter,
  type StoredObject,
} from '@copalibre/object-storage';
import {
  AuditReader,
  EnrollmentRepository,
  ObjectMetadataRepository,
  OrganizationAccessRepository,
  OrganizationRepository,
  OutboxReader,
  PersonRepository,
  TournamentRepository,
  withTransaction,
  type Database,
} from '@copalibre/persistence';
import { winConditionScript, type DisciplineDescriptor } from '@copalibre/domain';
import { createHash } from 'node:crypto';
import { createMigratedDatabase } from '../../../../packages/persistence/src/test-support/scratch-database.js';
import type { Kysely } from 'kysely';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { OrganizationAccessGuard } from '../auth/organization-access.guard.js';
import { RESOURCE_THROTTLE_LIMIT } from '../auth/principal-throttler.guard.js';
import type { AuthenticatedSubject } from '../auth/request-context.js';
import { TokenVerifier } from '../auth/token-verifier.js';
import { DATABASE } from '../database.token.js';
import { OBJECT_STORAGE } from '../object-storage.token.js';
import {
  ClubMediaController,
  OrganizationMediaController,
  PersonMediaController,
  TournamentMediaController,
} from './identity-media.controller.js';
import { applyApiPathPrefix } from '../http/api-path-prefix.js';
import { applyApiSecurityHeaders } from '../http/security-headers.js';

/**
 * The person-photo/club-emblem upload and public-serve endpoints through the
 * real HTTP stack: upload -> pending -> (mocked scanner)
 * passed -> public GET streams bytes; failed-scan -> public GET 404; absent
 * -> public GET 404; the public routes need no bearer token while the upload
 * routes still require the existing admin authorization.
 */

const AUDIT = { actor: 'user:seed', authorizationContext: 'seed' };
const ORG_PLACEHOLDER = 'unset';
let currentOrganizationId = '';
const CURRENT_ORG = (): string => currentOrganizationId;

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * A real, decodable PNG at the platform's profile-image contract size
 * — every upload test below needs bytes `sharp` can actually read dimensions
 * from, not the placeholder text buffers previous tests used, now that
 * `decodeImage()` runs every upload through `sharp(bytes).metadata()`.
 */
async function conformingPng(width = 410, height = 512): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 4, background: { r: 10, g: 10, b: 10, alpha: 1 } },
  })
    .png()
    .toBuffer();
}

function conformingSvg(width = 410, height = 512): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"></svg>`;
}

class FakeTokenVerifier {
  verify(token: string): Promise<AuthenticatedSubject> {
    const subjects: Record<string, AuthenticatedSubject> = {
      organizer: {
        subjectId: 'organizer-1',
        organizationId: ORG_PLACEHOLDER,
        scopes: ['copalibre.control'],
      },
      // a second admin principal, to prove per-principal throttle
      // buckets are tracked independently.
      'organizer-2': {
        subjectId: 'organizer-2',
        organizationId: ORG_PLACEHOLDER,
        scopes: ['copalibre.control'],
      },
      'tournament-admin-a': {
        subjectId: 'tournament-admin-a',
        organizationId: ORG_PLACEHOLDER,
        scopes: ['copalibre.control'],
      },
    };
    const subject = subjects[token];
    if (!subject) return Promise.reject(new Error('unknown token'));
    return Promise.resolve({ ...subject, organizationId: CURRENT_ORG() });
  }
}

/**
 * The real filesystem profile, recording every write: a missing key throws as
 * it does in production, which is how a missing rendition is detected.
 */
class RecordingStorage implements ObjectStorageAdapter {
  readonly profile = 'filesystem' as const;
  readonly writes: string[] = [];
  readonly deletes: string[] = [];
  constructor(private readonly inner: ObjectStorageAdapter) {}

  put(key: string, body: Uint8Array, contentType: string): Promise<ObjectReference> {
    this.writes.push(key);
    return this.inner.put(key, body, contentType);
  }
  get(reference: ObjectReference): Promise<StoredObject> {
    return this.inner.get(reference);
  }
  delete(reference: ObjectReference): Promise<void> {
    this.deletes.push(reference.key);
    return this.inner.delete(reference);
  }
}

async function solidPng(background: { r: number; g: number; b: number }): Promise<Buffer> {
  return sharp({
    create: { width: 410, height: 512, channels: 4, background: { ...background, alpha: 1 } },
  })
    .png()
    .toBuffer();
}

function descriptor(): DisciplineDescriptor {
  const descriptorId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  return {
    descriptorId,
    alias: 'orbital-field',
    version: '1.0.0',
    name: 'Orbital Field',
    attribution: { author: 'CopaLibre tests', licence: 'AGPL-3.0-only' },
    participantTypes: ['individual'],
    rosterConstraints: { minPlayers: 1, maxPlayers: 1 },
    segmentTypes: [{ name: 'half', label: 'Half', timed: true }],
    eventDefinitions: [],
    statistics: [],
    scoringInputs: [],
    availableFormats: ['single-elimination'],
    winCondition: winConditionScript('higher-score-wins', { unit: 'score' }),
    notificationRuleCapabilities: [],
    defaults: { scoring: { pointsPerWin: 3 }, tiebreakers: ['points'] },
    fieldPolicies: {},
  };
}

describe('person photo / club emblem upload and public serve (integration)', () => {
  let app: INestApplication;
  let scratch: Awaited<ReturnType<typeof createMigratedDatabase>>;
  let db: Kysely<Database>;
  let organizationAlias: string;
  let personId: string;
  let clubId: string;
  let tournamentAlias: string;
  let tournamentId: string;
  let storageRoot: string;
  let storage: RecordingStorage;

  beforeAll(async () => {
    storageRoot = await mkdtemp(join(tmpdir(), 'copalibre-identity-media-'));
    storage = new RecordingStorage(
      createObjectStorageAdapter({ profile: 'filesystem', rootDirectory: storageRoot }),
    );
    scratch = await createMigratedDatabase('identity-media-http');
    db = scratch.db;
    organizationAlias = 'liga-media';

    const organization = await withTransaction(db, (uow) =>
      new OrganizationRepository(db).create(uow, {
        alias: organizationAlias,
        name: 'Liga Media',
        ...AUDIT,
      }),
    );
    currentOrganizationId = organization.organizationId;

    const organizerToken = 'organizer-invite-token';
    await withTransaction(db, async (uow) => {
      const access = new OrganizationAccessRepository(db);
      await access.createInvitation(uow, {
        organizationId: organization.organizationId,
        recipientEmail: 'organizer-1@example.test',
        role: 'admin',
        status: 'active',
        token: organizerToken,
        tokenHash: hash(organizerToken),
        expiresAt: '2099-01-01T00:00:00.000Z',
        ...AUDIT,
      });
      await access.acceptInvitation(uow, {
        tokenHash: hash(organizerToken),
        subjectId: 'organizer-1',
        verifiedEmail: 'organizer-1@example.test',
        ...AUDIT,
      });
      // Second admin principal for the per-principal throttle test.
      const organizer2Token = 'organizer-2-invite-token';
      await access.createInvitation(uow, {
        organizationId: organization.organizationId,
        recipientEmail: 'organizer-2@example.test',
        role: 'admin',
        status: 'active',
        token: organizer2Token,
        tokenHash: hash(organizer2Token),
        expiresAt: '2099-01-01T00:00:00.000Z',
        ...AUDIT,
      });
      await access.acceptInvitation(uow, {
        tokenHash: hash(organizer2Token),
        subjectId: 'organizer-2',
        verifiedEmail: 'organizer-2@example.test',
        ...AUDIT,
      });
    });

    const person = await withTransaction(db, (uow) =>
      new PersonRepository(db).register(uow, {
        organizationId: organization.organizationId,
        displayName: 'Retrato Pendiente',
        ...AUDIT,
      }),
    );
    personId = person.person.personId;

    const club = await withTransaction(db, (uow) =>
      new EnrollmentRepository(db).createClub(uow, {
        organizationId: organization.organizationId,
        name: 'Club Escudo Pendiente',
        ...AUDIT,
      }),
    );
    clubId = club.clubId;

    tournamentAlias = 'torneo-emblem';
    const tournament = await withTransaction(db, async (uow) => {
      const d = descriptor();
      await new TournamentRepository(db).saveDescriptor(uow, d, {
        organizationId: organization.organizationId,
        ...AUDIT,
      });
      return new TournamentRepository(db).create(uow, {
        organizationId: organization.organizationId,
        alias: tournamentAlias,
        name: 'Torneo Emblem',
        descriptor: d,
        ...AUDIT,
      });
    });
    tournamentId = tournament.tournamentId;
    await withTransaction(db, async (uow) => {
      await new EnrollmentRepository(db).registerEntrant(uow, {
        organizationId: organization.organizationId,
        tournamentId,
        entrantRef: { kind: 'person', personId },
        ...AUDIT,
      });
      await new TournamentRepository(db).publish(uow, {
        tournamentId,
        organizationId: organization.organizationId,
        ...AUDIT,
      });
    });

    @Module({
      controllers: [
        PersonMediaController,
        ClubMediaController,
        OrganizationMediaController,
        TournamentMediaController,
      ],
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1_000 }])],
      providers: [
        { provide: DATABASE, useValue: db },
        { provide: TokenVerifier, useClass: FakeTokenVerifier },
        { provide: OBJECT_STORAGE, useValue: storage },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: OrganizationAccessGuard },
        { provide: APP_GUARD, useClass: PrincipalThrottlerGuard },
        Reflector,
      ],
    })
    class TestModule {}

    const moduleRef = await Test.createTestingModule({ imports: [TestModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    applyApiPathPrefix(app);
    // As main.ts does: what an uploaded image is served with includes these headers.
    await applyApiSecurityHeaders(app as NestFastifyApplication);
    app.useGlobalPipes(createApiValidationPipe());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    await scratch?.drop();
    await rm(storageRoot, { recursive: true, force: true });
  });

  function inject(options: Parameters<NestFastifyApplication['inject']>[0]) {
    return (app as NestFastifyApplication).inject(options);
  }

  it('refuses an unauthenticated upload attempt', async () => {
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
      payload: { filename: 'p.png', contentType: 'image/png', contentBase64: 'AA==' },
    });
    expect(response.statusCode).toBe(401);
  });

  // the global ValidationPipe rejects a body failing its DTO with 400
  // at the edge, instead of surfacing as a handler error (500).
  it('refuses an authenticated photo upload missing contentBase64 with 400', async () => {
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
      headers: { authorization: 'Bearer organizer' },
      payload: { filename: 'photo.png', contentType: 'image/png' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('404s a person with no photo, on the unauthenticated public route', async () => {
    const response = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
    });
    expect(response.statusCode).toBe(404);
  });

  it('uploads, serves 202 while pending, then streams once the scan passes — with no token on the GET', async () => {
    const bytes = await conformingPng();
    const contentBase64 = bytes.toString('base64');
    const upload = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
      headers: { authorization: 'Bearer organizer' },
      payload: { filename: 'photo.png', contentType: 'image/png', contentBase64 },
    });
    expect(upload.statusCode).toBe(201);
    const { objectId } = upload.json() as { objectId: string };

    const pending = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
    });
    expect(pending.statusCode).toBe(202);
    expect(pending.rawPayload.length).toBe(0);

    await new ObjectMetadataRepository(db).markPassed(objectId);

    const passed = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
    });
    expect(passed.statusCode).toBe(200);
    expect(passed.headers['content-type']).toBe('image/png');
    expect(Buffer.from(passed.rawPayload).equals(bytes)).toBe(true);
  });

  it('keeps a traversal filename inside the person and serves the decoded type, not the declared one', async () => {
    const bytes = await conformingPng();
    const upload = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: '../../../../another-organization/persons/x/photo.png',
        contentType: 'text/html',
        contentBase64: bytes.toString('base64'),
      },
    });
    expect(upload.statusCode).toBe(201);
    const { objectId } = upload.json() as { objectId: string };

    const stored = await new ObjectMetadataRepository(db).findById(objectId);
    expect(stored?.storageKey).toMatch(
      new RegExp(`^${currentOrganizationId}/persons/${personId}/[0-9a-f-]+-photo\\.png$`),
    );
    expect(stored?.contentType).toBe('image/png');

    await new ObjectMetadataRepository(db).markPassed(objectId);
    const served = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
    });
    expect(served.headers['content-type']).toBe('image/png');
  });

  it('serves an uploaded SVG under a policy that runs none of its script', async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="410" height="512"><script>alert(1)</script></svg>`;
    const upload = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/clubs/${clubId}/emblem`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: 'emblem.png',
        contentType: 'image/png',
        contentBase64: Buffer.from(svg).toString('base64'),
      },
    });
    expect(upload.statusCode).toBe(201);
    const { objectId } = upload.json() as { objectId: string };
    await new ObjectMetadataRepository(db).markPassed(objectId);
    const served = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/clubs/${clubId}/emblem`,
    });
    expect(served.headers['content-type']).toBe('image/svg+xml');
    expect(served.headers['content-security-policy']).toContain("default-src 'none'");
    expect(served.headers['x-content-type-options']).toBe('nosniff');
  });

  it('refuses an image larger than the decoded size limit before storing anything', async () => {
    const count = async () =>
      (await db.selectFrom('object_metadata').select('object_id').execute()).length;
    const before = await count();
    const upload = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: 'photo.png',
        contentType: 'image/png',
        contentBase64: Buffer.alloc(10 * 1024 * 1024 + 1).toString('base64'),
      },
    });
    expect(upload.statusCode).toBeGreaterThanOrEqual(400);
    expect(upload.statusCode).toBeLessThan(500);
    expect(await count()).toBe(before);
  });

  it('refuses an image format uploads do not take', async () => {
    const tiff = await sharp({
      create: { width: 410, height: 512, channels: 3, background: { r: 0, g: 0, b: 0 } },
    })
      .tiff()
      .toBuffer();
    const upload = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: 'photo.png',
        contentType: 'image/png',
        contentBase64: tiff.toString('base64'),
      },
    });
    expect(upload.statusCode).toBe(400);
  });

  it('404s once a photo fails validation, never serving a flagged object', async () => {
    const flaggedPerson = await withTransaction(db, (uow) =>
      new PersonRepository(db).register(uow, {
        organizationId: currentOrganizationId,
        displayName: 'Retrato Rechazado',
        ...AUDIT,
      }),
    );

    const contentBase64 = (await conformingPng()).toString('base64');
    const upload = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${flaggedPerson.person.personId}/photo`,
      headers: { authorization: 'Bearer organizer' },
      payload: { filename: 'photo.png', contentType: 'image/png', contentBase64 },
    });
    const { objectId } = upload.json() as { objectId: string };

    await withTransaction(db, (uow) =>
      new ObjectMetadataRepository(db).markFailed(uow, objectId, 'malware detected', {
        organizationId: currentOrganizationId,
        ...AUDIT,
      }),
    );

    const response = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/persons/${flaggedPerson.person.personId}/photo`,
    });
    expect(response.statusCode).toBe(404);
  });

  it('refuses a person photo upload with the wrong height', async () => {
    const bytes = await conformingPng(410, 800);
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: 'photo.png',
        contentType: 'image/png',
        contentBase64: bytes.toString('base64'),
      },
    });
    expect(response.statusCode).toBe(400);
  });

  it('refuses a person photo upload with the wrong width (a different aspect ratio)', async () => {
    const bytes = await conformingPng(200, 512);
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/photo`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: 'photo.png',
        contentType: 'image/png',
        contentBase64: bytes.toString('base64'),
      },
    });
    expect(response.statusCode).toBe(400);
  });

  it('uploads and serves a club emblem the same way, unauthenticated on the GET', async () => {
    const svg = conformingSvg();
    const contentBase64 = Buffer.from(svg).toString('base64');
    const upload = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/clubs/${clubId}/emblem`,
      headers: { authorization: 'Bearer organizer' },
      payload: { filename: 'emblem.svg', contentType: 'image/svg+xml', contentBase64 },
    });
    expect(upload.statusCode).toBe(201);
    const { objectId } = upload.json() as { objectId: string };
    await new ObjectMetadataRepository(db).markPassed(objectId);

    const response = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/clubs/${clubId}/emblem`,
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/svg+xml');
    expect(response.rawPayload.toString()).toBe(svg);
  });

  it('refuses a club emblem whose declared dimensions are the wrong aspect ratio', async () => {
    const svg = conformingSvg(410, 410);
    const contentBase64 = Buffer.from(svg).toString('base64');
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/clubs/${clubId}/emblem`,
      headers: { authorization: 'Bearer organizer' },
      payload: { filename: 'emblem.svg', contentType: 'image/svg+xml', contentBase64 },
    });
    expect(response.statusCode).toBe(400);
  });

  it('refuses an unauthenticated organization emblem upload', async () => {
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/emblem`,
      payload: { filename: 'o.png', contentType: 'image/png', contentBase64: 'AA==' },
    });
    expect(response.statusCode).toBe(401);
  });

  it('404s an emblem request for an organization alias that does not exist', async () => {
    const response = await inject({
      method: 'GET',
      url: `/api/organizations/no-such-org/emblem`,
    });
    expect(response.statusCode).toBe(404);
  });

  it('uploads and serves an organization emblem, unauthenticated on the GET', async () => {
    const svg = conformingSvg();
    const contentBase64 = Buffer.from(svg).toString('base64');
    const upload = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/emblem`,
      headers: { authorization: 'Bearer organizer' },
      payload: { filename: 'emblem.svg', contentType: 'image/svg+xml', contentBase64 },
    });
    expect(upload.statusCode).toBe(201);
    const { objectId } = upload.json() as { objectId: string };

    // Enqueued (pending) on the same transaction as the metadata row.
    // ordering) — served as 202 with no body until the async scan passes it.
    const pending = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/emblem`,
    });
    expect(pending.statusCode).toBe(202);

    await new ObjectMetadataRepository(db).markPassed(objectId);

    const response = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/emblem`,
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('image/svg+xml');
    expect(response.rawPayload.toString()).toBe(svg);
  });

  it('refuses an organization emblem upload with the wrong height', async () => {
    const bytes = await conformingPng(410, 600);
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/emblem`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: 'emblem.png',
        contentType: 'image/png',
        contentBase64: bytes.toString('base64'),
      },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).not.toHaveProperty('objectId');
  });

  it('refuses an organization emblem upload with the wrong width (a different aspect ratio)', async () => {
    const bytes = await conformingPng(300, 512);
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/emblem`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: 'emblem.png',
        contentType: 'image/png',
        contentBase64: bytes.toString('base64'),
      },
    });
    expect(response.statusCode).toBe(400);
  });

  it('accepts an organization emblem exactly on the 1% dimension tolerance boundary', async () => {
    // 410 * 1.01 = 414.1, 512 * 1.01 = 517.12 — the widest a still-conforming
    // upload can be; a regression that tightens the check would refuse this.
    const bytes = await conformingPng(414, 517);
    const response = await inject({
      method: 'POST',
      url: `/api/organizations/${organizationAlias}/emblem`,
      headers: { authorization: 'Bearer organizer' },
      payload: {
        filename: 'emblem.png',
        contentType: 'image/png',
        contentBase64: bytes.toString('base64'),
      },
    });
    expect(response.statusCode).toBe(201);
  });

  it('sets and clears a nationality through the authenticated PATCH route', async () => {
    const set = await inject({
      method: 'PATCH',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/nationality`,
      headers: { authorization: 'Bearer organizer' },
      payload: { nationality: 'AR' },
    });
    expect(set.statusCode).toBe(200);
    expect(set.json()).toMatchObject({ personId, nationality: 'AR' });

    const cleared = await inject({
      method: 'PATCH',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/nationality`,
      headers: { authorization: 'Bearer organizer' },
      payload: { nationality: null },
    });
    expect(cleared.statusCode).toBe(200);
    expect(cleared.json()).toMatchObject({ personId, nationality: null });
  });

  it('audits and publishes each public-visibility change in the same transaction', async () => {
    const hide = await inject({
      method: 'PATCH',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/public-visibility`,
      headers: { authorization: 'Bearer organizer' },
      payload: { hiddenFromPublic: true },
    });
    expect(hide.statusCode).toBe(200);
    expect(hide.json()).toEqual({ personId, hiddenFromPublic: true });

    const unhide = await inject({
      method: 'PATCH',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/public-visibility`,
      headers: { authorization: 'Bearer organizer' },
      payload: { hiddenFromPublic: false },
    });
    expect(unhide.statusCode).toBe(200);
    expect(unhide.json()).toEqual({ personId, hiddenFromPublic: false });

    const history = await new AuditReader(db).historyFor('person', personId);
    const changes = history.filter(
      (record) => record.action === 'person.public-visibility-updated',
    );
    expect(changes.slice(-2)).toMatchObject([
      {
        actor: 'user:organizer-1',
        previousState: { hiddenFromPublic: false },
        resultingState: { hiddenFromPublic: true },
      },
      {
        actor: 'user:organizer-1',
        previousState: { hiddenFromPublic: true },
        resultingState: { hiddenFromPublic: false },
      },
    ]);
    const events = (await new OutboxReader(db).pending(10_000)).filter(
      (event) =>
        event.entityId === personId && event.eventType === 'person.public-visibility-updated',
    );
    expect(events.slice(-2).map((event) => event.payload.hiddenFromPublic)).toEqual([true, false]);
  });

  it('reads a person’s profile for an admin, refusing an unauthenticated request', async () => {
    const anonymous = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/persons/${personId}`,
    });
    expect(anonymous.statusCode).toBe(401);

    const response = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/persons/${personId}`,
      headers: { authorization: 'Bearer organizer' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ personId, displayName: 'Retrato Pendiente' });
  });

  it('404s a person profile request for an unknown person', async () => {
    const response = await inject({
      method: 'GET',
      url: `/api/organizations/${organizationAlias}/persons/00000000-0000-7000-8000-000000000099`,
      headers: { authorization: 'Bearer organizer' },
    });
    expect(response.statusCode).toBe(404);
  });

  it('refuses an unauthenticated nationality change', async () => {
    const response = await inject({
      method: 'PATCH',
      url: `/api/organizations/${organizationAlias}/persons/${personId}/nationality`,
      payload: { nationality: 'AR' },
    });
    expect(response.statusCode).toBe(401);
  });

  it('throttles photo uploads per principal and tracks principals independently', async () => {
    const uploadAs = async (token: string): Promise<{ statusCode: number }> => {
      const person = await withTransaction(db, (uow) =>
        new PersonRepository(db).register(uow, {
          organizationId: currentOrganizationId,
          displayName: 'Retrato Throttle',
          ...AUDIT,
        }),
      );
      const response = await inject({
        method: 'POST',
        url: `/api/organizations/${organizationAlias}/persons/${person.person.personId}/photo`,
        headers: { authorization: `Bearer ${token}` },
        payload: {
          filename: 'photo.png',
          contentType: 'image/png',
          contentBase64: (await conformingPng()).toString('base64'),
        },
      });
      return response;
    };

    // Exhaust the first principal's bucket. Uploads before the limit succeed
    // normally; the request that exceeds it is rejected with 429 without
    // reaching the handler.
    let sawThrottled = false;
    for (let i = 0; i < RESOURCE_THROTTLE_LIMIT * 2 && !sawThrottled; i++) {
      const response = await uploadAs('organizer');
      if (response.statusCode === 429) sawThrottled = true;
      else expect(response.statusCode).toBe(201);
    }
    expect(sawThrottled).toBe(true);

    // The second principal's bucket is untouched — an admin uploading in the
    // same window is not locked out by someone else's volume.
    const otherPrincipal = await uploadAs('organizer-2');
    expect(otherPrincipal.statusCode).toBe(201);
  });

  describe('tournament emblem lifecycle', () => {
    it('404s when no emblem has been uploaded', async () => {
      const response = await inject({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
      });
      expect(response.statusCode).toBe(404);
    });

    it('refuses non-conforming dimensions with 400', async () => {
      const nonConforming = await conformingPng(100, 100);
      const response = await inject({
        method: 'POST',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
        headers: { authorization: 'Bearer organizer' },
        payload: {
          filename: 'emblem-bad.png',
          contentType: 'image/png',
          contentBase64: nonConforming.toString('base64'),
        },
      });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        errorCode: 'identity-media-bad-request',
      });
    });

    it('uploads valid image, streams once passed, and updates tournament record', async () => {
      const bytes = await conformingPng();
      const upload = await inject({
        method: 'POST',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
        headers: { authorization: 'Bearer organizer' },
        payload: {
          filename: 'tournament-emblem.png',
          contentType: 'image/png',
          contentBase64: bytes.toString('base64'),
        },
      });
      expect(upload.statusCode).toBe(201);
      const { objectId } = upload.json() as { objectId: string };
      expect(objectId).toBeDefined();

      // Tournament record now has emblemObjectId
      const tournament = await new TournamentRepository(db).findById(tournamentId);
      expect(tournament?.emblemObjectId).toBe(objectId);

      // Pending state returns 202
      const pending = await inject({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
      });
      expect(pending.statusCode).toBe(202);

      // Mark passed and verify GET streams bytes
      await new ObjectMetadataRepository(db).markPassed(objectId);

      const passed = await inject({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
      });
      expect(passed.statusCode).toBe(200);
      expect(passed.headers['content-type']).toBe('image/png');
      expect(Buffer.from(passed.rawPayload).equals(bytes)).toBe(true);
    });

    it('deletes tournament emblem, clearing reference and stored object metadata', async () => {
      const deleteRes = await inject({
        method: 'DELETE',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
        headers: { authorization: 'Bearer organizer' },
      });
      expect(deleteRes.statusCode).toBe(200);
      expect(deleteRes.json()).toEqual({ ok: true });

      // Tournament record no longer has emblemObjectId
      const tournament = await new TournamentRepository(db).findById(tournamentId);
      expect(tournament?.emblemObjectId).toBeUndefined();

      // Subsequent GET 404s
      const after = await inject({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
      });
      expect(after.statusCode).toBe(404);
    });

    it('404s when attempting to delete an emblem from a tournament that has none', async () => {
      const deleteAgain = await inject({
        method: 'DELETE',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
        headers: { authorization: 'Bearer organizer' },
      });
      expect(deleteAgain.statusCode).toBe(404);
    });
  });

  describe('emblem renditions', () => {
    const routes = (): readonly (readonly [string, string])[] => [
      ['organization', `/api/organizations/${organizationAlias}/emblem`],
      ['club', `/api/organizations/${organizationAlias}/clubs/${clubId}/emblem`],
      [
        'tournament',
        `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
      ],
    ];

    async function upload(url: string, bytes: Buffer, filename = 'emblem.png') {
      const response = await inject({
        method: 'POST',
        url,
        headers: { authorization: 'Bearer organizer' },
        payload: { filename, contentType: 'image/png', contentBase64: bytes.toString('base64') },
      });
      expect(response.statusCode).toBe(201);
      const { objectId } = response.json() as { objectId: string };
      const metadata = await new ObjectMetadataRepository(db).findById(objectId);
      return { objectId, storageKey: metadata?.storageKey ?? '' };
    }

    it.each([0, 1, 2])('serves, stores once and refuses widths on route %i', async (index) => {
      const [, url] = routes()[index] ?? ['', ''];
      const original = await solidPng({ r: 200, g: 30, b: 30 });
      const { objectId, storageKey } = await upload(url, original);
      const renditionKey = emblemRenditionKey(storageKey, 128);

      // Pending: the same 202 as the original, and nothing rendered.
      const pending = await inject({ method: 'GET', url: `${url}?width=64` });
      expect(pending.statusCode).toBe(202);
      expect(storage.writes).not.toContain(emblemRenditionKey(storageKey, 64));

      await new ObjectMetadataRepository(db).markPassed(objectId);

      const first = await inject({ method: 'GET', url: `${url}?width=128` });
      expect(first.statusCode).toBe(200);
      expect(first.headers['content-type']).toBe('image/webp');
      expect(first.headers['cache-control']).toBe('public, max-age=31536000, immutable');
      expect(await sharp(first.rawPayload).metadata()).toMatchObject({
        format: 'webp',
        width: 128,
        height: 160,
      });
      expect(storage.writes.filter((key) => key === renditionKey)).toHaveLength(1);

      const second = await inject({ method: 'GET', url: `${url}?width=128` });
      expect(second.statusCode).toBe(200);
      expect(Buffer.from(second.rawPayload).equals(Buffer.from(first.rawPayload))).toBe(true);
      expect(storage.writes.filter((key) => key === renditionKey)).toHaveLength(1);

      const writesBefore = storage.writes.length;
      for (const width of ['100', '410', 'abc', '']) {
        const refused = await inject({ method: 'GET', url: `${url}?width=${width}` });
        expect(refused.statusCode).toBe(400);
        expect(refused.json().detail ?? refused.body).toContain('64, 128, 256');
      }
      expect(storage.writes).toHaveLength(writesBefore);

      const unchanged = await inject({ method: 'GET', url });
      expect(unchanged.statusCode).toBe(200);
      expect(unchanged.headers['content-type']).toBe('image/png');
      expect(Buffer.from(unchanged.rawPayload).equals(original)).toBe(true);
    });

    it('serves an SVG emblem as stored when a width is asked', async () => {
      const [, url] = routes()[1] ?? ['', ''];
      const svg = conformingSvg();
      const response = await inject({
        method: 'POST',
        url,
        headers: { authorization: 'Bearer organizer' },
        payload: {
          filename: 'emblem.svg',
          contentType: 'image/svg+xml',
          contentBase64: Buffer.from(svg).toString('base64'),
        },
      });
      const { objectId } = response.json() as { objectId: string };
      await new ObjectMetadataRepository(db).markPassed(objectId);

      const served = await inject({ method: 'GET', url: `${url}?width=64` });
      expect(served.statusCode).toBe(200);
      expect(served.headers['content-type']).toBe('image/svg+xml');
      expect(served.rawPayload.toString()).toBe(svg);
    });

    it('serves a rendition of the new image once a club replaces its emblem', async () => {
      const [, url] = routes()[1] ?? ['', ''];
      const red = await upload(url, await solidPng({ r: 220, g: 20, b: 20 }), 'red.png');
      await new ObjectMetadataRepository(db).markPassed(red.objectId);
      expect((await inject({ method: 'GET', url: `${url}?width=64` })).statusCode).toBe(200);

      const blue = await upload(url, await solidPng({ r: 20, g: 20, b: 220 }), 'blue.png');
      await new ObjectMetadataRepository(db).markPassed(blue.objectId);
      const replaced = await inject({ method: 'GET', url: `${url}?width=64` });

      const [redChannel, , blueChannel] = (await sharp(replaced.rawPayload).stats()).channels;
      expect(blueChannel?.mean).toBeGreaterThan(150);
      expect(redChannel?.mean).toBeLessThan(80);
      expect(blue.storageKey).not.toBe(red.storageKey);
    });
  });

  describe('tenant and tournament media scoping', () => {
    it('returns 404 for a minor photo requested through an unrelated public adult tournament', async () => {
      const bytes = await conformingPng();
      const minor = await withTransaction(db, (uow) =>
        new PersonRepository(db).register(uow, {
          organizationId: currentOrganizationId,
          displayName: 'Jugador Menor',
          ...AUDIT,
        }),
      );
      const minorId = minor.person.personId;

      const upload = await inject({
        method: 'POST',
        url: `/api/organizations/${organizationAlias}/persons/${minorId}/photo`,
        headers: { authorization: 'Bearer organizer-2' },
        payload: {
          filename: 'minor.png',
          contentType: 'image/png',
          contentBase64: bytes.toString('base64'),
        },
      });
      expect(upload.statusCode).toBe(201);
      const { objectId } = upload.json() as { objectId: string };
      await new ObjectMetadataRepository(db).markPassed(objectId);

      const d = descriptor();
      const { adult, youth } = await withTransaction(db, async (uow) => {
        const tournaments = new TournamentRepository(db);
        const adultCreated = await tournaments.create(uow, {
          organizationId: currentOrganizationId,
          alias: 'adult-open-media',
          name: 'Adult Open',
          descriptor: d,
          ...AUDIT,
        });
        const youthCreated = await tournaments.create(uow, {
          organizationId: currentOrganizationId,
          alias: 'youth-closed-media',
          name: 'Youth Closed',
          descriptor: d,
          ...AUDIT,
        });
        await new EnrollmentRepository(db).registerEntrant(uow, {
          organizationId: currentOrganizationId,
          tournamentId: youthCreated.tournamentId,
          entrantRef: { kind: 'person', personId: minorId },
          ...AUDIT,
        });
        return { adult: adultCreated, youth: youthCreated };
      });
      await withTransaction(db, async (uow) => {
        const tournaments = new TournamentRepository(db);
        await tournaments.publish(uow, {
          tournamentId: adult.tournamentId,
          organizationId: currentOrganizationId,
          ...AUDIT,
        });
        await tournaments.publish(uow, {
          tournamentId: youth.tournamentId,
          organizationId: currentOrganizationId,
          ...AUDIT,
        });
        await tournaments.setPublicationPrivacy(uow, {
          tournamentId: youth.tournamentId,
          organizationId: currentOrganizationId,
          includesMinors: true,
          showYouthProfiles: false,
          ...AUDIT,
        });
      });
      const adultAlias = adult.alias;
      const youthAlias = youth.alias;

      const youthRes = await inject({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${youthAlias}/persons/${minorId}/photo`,
      });
      expect(youthRes.statusCode).toBe(404);

      const crossTournamentRes = await inject({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${adultAlias}/persons/${minorId}/photo`,
      });
      expect(crossTournamentRes.statusCode).toBe(404);
    });

    it('refuses a tournament-scoped admin mutating another tournament emblem with 403', async () => {
      const bytes = await conformingPng();
      const d = descriptor();
      const tourB = await withTransaction(db, async (uow) => {
        const t = await new TournamentRepository(db).create(uow, {
          organizationId: currentOrganizationId,
          alias: 'tour-b-emblem',
          name: 'Tour B',
          descriptor: d,
          ...AUDIT,
        });
        const access = new OrganizationAccessRepository(db);
        const scopedToken = 'tournament-admin-a-invite';
        await access.createInvitation(uow, {
          organizationId: currentOrganizationId,
          recipientEmail: 'tour-admin-a@example.test',
          role: 'tournament-admin',
          status: 'active',
          tournamentId,
          token: scopedToken,
          tokenHash: hash(scopedToken),
          expiresAt: '2099-01-01T00:00:00.000Z',
          ...AUDIT,
        });
        await access.acceptInvitation(uow, {
          tokenHash: hash(scopedToken),
          subjectId: 'tournament-admin-a',
          verifiedEmail: 'tour-admin-a@example.test',
          ...AUDIT,
        });
        return t;
      });

      const uploadOther = await inject({
        method: 'POST',
        url: `/api/organizations/${organizationAlias}/tournaments/${tourB.alias}/emblem`,
        headers: { authorization: 'Bearer tournament-admin-a' },
        payload: {
          filename: 'emblem.png',
          contentType: 'image/png',
          contentBase64: bytes.toString('base64'),
        },
      });
      expect(uploadOther.statusCode).toBe(403);

      const deleteOther = await inject({
        method: 'DELETE',
        url: `/api/organizations/${organizationAlias}/tournaments/${tourB.alias}/emblem`,
        headers: { authorization: 'Bearer tournament-admin-a' },
      });
      expect(deleteOther.statusCode).toBe(403);
    });

    it('returns 404 when serving a club emblem under a mismatched organizationAlias', async () => {
      const otherOrg = await withTransaction(db, (uow) =>
        new OrganizationRepository(db).create(uow, {
          alias: 'other-org-media',
          name: 'Other Org',
          ...AUDIT,
        }),
      );

      const res = await inject({
        method: 'GET',
        url: `/api/organizations/${otherOrg.alias}/clubs/${clubId}/emblem`,
      });
      expect(res.statusCode).toBe(404);
    });

    it('deletes original and rendition blobs on deleteEmblem', async () => {
      const bytes = await solidPng({ r: 30, g: 120, b: 200 });
      const upload = await inject({
        method: 'POST',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
        headers: { authorization: 'Bearer organizer' },
        payload: {
          filename: 'cleanup-emblem.png',
          contentType: 'image/png',
          contentBase64: bytes.toString('base64'),
        },
      });
      expect(upload.statusCode).toBe(201);
      const { objectId } = upload.json() as { objectId: string };
      const metadata = await new ObjectMetadataRepository(db).findById(objectId);
      if (!metadata) throw new Error('Expected object metadata');
      const storageKey = metadata.storageKey;
      await new ObjectMetadataRepository(db).markPassed(objectId);

      // Materialize a rendition before deleting
      const renditionRes = await inject({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem?width=64`,
      });
      expect(renditionRes.statusCode).toBe(200);
      const renditionKey = emblemRenditionKey(storageKey, 64);
      await expect(storage.get({ key: storageKey })).resolves.toBeDefined();
      await expect(storage.get({ key: renditionKey })).resolves.toBeDefined();

      storage.deletes.length = 0;
      const deleteRes = await inject({
        method: 'DELETE',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
        headers: { authorization: 'Bearer organizer' },
      });
      expect(deleteRes.statusCode).toBe(200);
      expect(storage.deletes).toContain(storageKey);
      expect(storage.deletes).toContain(renditionKey);
      await expect(storage.get({ key: storageKey })).rejects.toThrow();
      await expect(storage.get({ key: renditionKey })).rejects.toThrow();
    });

    it('removes superseded blobs post-commit when replacing an emblem and deletes orphan blobs on DB rollback', async () => {
      const firstBytes = await solidPng({ r: 200, g: 50, b: 50 });
      const firstUpload = await inject({
        method: 'POST',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
        headers: { authorization: 'Bearer organizer' },
        payload: {
          filename: 'first-emblem.png',
          contentType: 'image/png',
          contentBase64: firstBytes.toString('base64'),
        },
      });
      expect(firstUpload.statusCode).toBe(201);
      const firstId = (firstUpload.json() as { objectId: string }).objectId;
      const firstMeta = await new ObjectMetadataRepository(db).findById(firstId);
      if (!firstMeta) throw new Error('Expected first emblem metadata');
      const firstKey = firstMeta.storageKey;

      const secondBytes = await solidPng({ r: 50, g: 200, b: 50 });
      storage.deletes.length = 0;
      const secondUpload = await inject({
        method: 'POST',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
        headers: { authorization: 'Bearer organizer' },
        payload: {
          filename: 'second-emblem.png',
          contentType: 'image/png',
          contentBase64: secondBytes.toString('base64'),
        },
      });
      expect(secondUpload.statusCode).toBe(201);
      expect(storage.deletes).toContain(firstKey);
      await expect(storage.get({ key: firstKey })).rejects.toThrow();
      expect(await new ObjectMetadataRepository(db).findById(firstId)).toBeUndefined();

      // Now simulate a DB transaction failure after storage.put
      storage.writes.length = 0;
      storage.deletes.length = 0;
      const saveSpy = vi
        .spyOn(ObjectMetadataRepository.prototype, 'save')
        .mockRejectedValueOnce(new Error('simulated db failure'));

      try {
        const failedUpload = await inject({
          method: 'POST',
          url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/emblem`,
          headers: { authorization: 'Bearer organizer' },
          payload: {
            filename: 'rollback-emblem.png',
            contentType: 'image/png',
            contentBase64: secondBytes.toString('base64'),
          },
        });
        expect(failedUpload.statusCode).toBe(500);
        expect(storage.writes).toHaveLength(1);
        const orphanKey = storage.writes[0] ?? '';
        expect(storage.deletes).toContain(orphanKey);
        await expect(storage.get({ key: orphanKey })).rejects.toThrow();
      } finally {
        saveSpy.mockRestore();
      }
    });
  });
});
