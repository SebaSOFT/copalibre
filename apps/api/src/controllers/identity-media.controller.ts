import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { NotFoundException } from '../http/error-contract.js';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import type { Kysely } from 'kysely';
import { type ObjectStorageAdapter } from '@copalibre/object-storage';
import {
  EnrollmentRepository,
  ObjectMetadataRepository,
  OrganizationRepository,
  PersonRepository,
  TournamentRepository,
  newId,
  withTransaction,
  type Database,
} from '@copalibre/persistence';
import { RequireOrganizationCapability } from '../auth/access-requirement.js';
import type { RequestWithSubject } from '../auth/request-context.js';
import {
  RESOURCE_THROTTLE_LIMIT,
  RESOURCE_THROTTLE_TTL_MS,
} from '../auth/principal-throttler.guard.js';
import { SecurityPlaneTag } from '../auth/security-plane.js';
import { SharedThrottle } from '../auth/shared-throttle.decorator.js';
import { DATABASE } from '../database.token.js';
import { OBJECT_STORAGE } from '../object-storage.token.js';
import {
  DeleteEmblemResponse,
  PersonPublicVisibilityResponse,
  PersonNationalityResponse,
  PersonResponse,
  SetPersonPublicVisibilityRequest,
  SetPersonNationalityRequest,
  UploadImageRequest,
  UploadImageResponse,
} from '../dto/identity-media.dto.js';
import { enforcePolicy } from '../policy/resource-policy.js';
import { recordSensitiveRead } from '../http/sensitive-read-audit.js';
import {
  actorOf,
  decodeImage,
  deleteStoredObjectWithRenditions,
  EmblemWidthQuery,
  isPersonInTournament,
  parseEmblemWidth,
  persistUploadWithRollback,
  resolveAdminOrganization,
  resolveTournament,
  streamEmblem,
  streamStoredObject,
} from './identity-media-support.js';

/**
 * Person photo and club emblem upload/serve.
 *
 * Person and club images resolve their stored object reference server-side.
 * Tournament-scoped public person-photo requests apply that tournament's
 * youth visibility settings before returning the bytes.
 */
@ApiTags('persons')
@Controller('organizations/:organizationAlias/persons/:personId')
export class PersonMediaController {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorageAdapter,
  ) {}

  @Get()
  @SecurityPlaneTag('admin-control')
  @RequireOrganizationCapability('org.manage-persons')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Read a person’s profile (display name, nationality, photo, natural key)',
  })
  @ApiOkResponse({ type: PersonResponse })
  async getPerson(
    @Param('organizationAlias') organizationAlias: string,
    @Param('personId') personId: string,
    @Req() request: RequestWithSubject,
  ): Promise<PersonResponse> {
    const organizationId = await resolveAdminOrganization(this.db, organizationAlias, request);
    const person = await new PersonRepository(this.db).findPerson(personId);
    if (!person || person.organizationId !== organizationId) {
      throw new NotFoundException(`No person "${personId}" in this organization`, {
        errorCode: 'identity-media-not-found',
      });
    }
    await recordSensitiveRead(this.db, {
      organizationId,
      entityType: 'person',
      entityId: personId,
      action: 'person.profile-read',
      subject: request.subject,
    });
    return {
      personId: person.personId,
      displayName: person.displayName,
      ...(person.nationality === undefined ? {} : { nationality: person.nationality }),
      ...(person.photoObjectId === undefined ? {} : { photoObjectId: person.photoObjectId }),
      ...(person.naturalKey === undefined ? {} : { naturalKey: person.naturalKey }),
      hiddenFromPublic: person.hiddenFromPublic ?? false,
    };
  }

  @Post('photo')
  @Throttle({ default: { limit: RESOURCE_THROTTLE_LIMIT, ttl: RESOURCE_THROTTLE_TTL_MS } })
  @SharedThrottle()
  @SecurityPlaneTag('admin-control')
  @RequireOrganizationCapability('org.manage-persons')
  @ApiBearerAuth()
  @ApiOperation({ summary: "Upload a person's photo (must be exactly 410×512px, ±1%)" })
  @ApiCreatedResponse({ type: UploadImageResponse })
  async uploadPhoto(
    @Param('organizationAlias') organizationAlias: string,
    @Param('personId') personId: string,
    @Body() body: UploadImageRequest,
    @Req() request: RequestWithSubject,
  ): Promise<UploadImageResponse> {
    const organizationId = await resolveAdminOrganization(this.db, organizationAlias, request);
    const person = await new PersonRepository(this.db).findPerson(personId);
    if (!person || person.organizationId !== organizationId) {
      throw new NotFoundException(`No person "${personId}" in this organization`, {
        errorCode: 'identity-media-not-found',
      });
    }

    const { bytes, contentType, name } = await decodeImage(body);
    const reference = await this.storage.put(
      `${organizationId}/persons/${personId}/${newId()}-${name}`,
      bytes,
      contentType,
    );
    const actor = actorOf(request);

    const objectId = await persistUploadWithRollback(
      this.db,
      this.storage,
      {
        organizationId,
        storageKey: reference.key,
        contentType,
        sizeBytes: bytes.length,
        actor,
        previousObjectId: person.photoObjectId,
      },
      async (uow, newObjectId) => {
        await new PersonRepository(this.db).setPhoto(uow, {
          personId,
          organizationId,
          photoObjectId: newObjectId,
          actor,
          authorizationContext: 'copalibre.control',
        });
      },
    );

    return { objectId };
  }

  @Get('photo')
  @SecurityPlaneTag('public-read')
  @ApiOperation({ summary: "Stream a person's photo when a public tournament allows it" })
  @ApiOkResponse({ description: 'Image bytes', schema: { type: 'string', format: 'binary' } })
  async servePhoto(
    @Param('organizationAlias') organizationAlias: string,
    @Param('personId') personId: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<Buffer | undefined> {
    const organization = await new OrganizationRepository(this.db).findByAlias(organizationAlias);
    if (!organization) {
      throw new NotFoundException('No public photo for this person', {
        errorCode: 'identity-media-not-found',
      });
    }
    const person = await new PersonRepository(this.db).findPerson(personId);
    if (
      !person ||
      person.organizationId !== organization.organizationId ||
      person.hiddenFromPublic === true ||
      !person.photoObjectId
    ) {
      throw new NotFoundException('No public photo for this person', {
        errorCode: 'identity-media-not-found',
      });
    }
    const publicTeamEntry = await this.db
      .selectFrom('players')
      .innerJoin('teams', 'teams.team_id', 'players.team_id')
      .innerJoin('entrants', 'entrants.team_id', 'teams.team_id')
      .innerJoin('tournaments', 'tournaments.tournament_id', 'entrants.tournament_id')
      .select('tournaments.tournament_id')
      .where('players.person_id', '=', personId)
      .where('tournaments.organization_id', '=', organization.organizationId)
      .where('tournaments.status', '!=', 'draft')
      .where((eb) =>
        eb.or([
          eb('tournaments.includes_minors', '=', false),
          eb('tournaments.show_youth_profiles', '=', true),
        ]),
      )
      .limit(1)
      .executeTakeFirst();
    const publicIndividualEntry = await this.db
      .selectFrom('entrants')
      .innerJoin('tournaments', 'tournaments.tournament_id', 'entrants.tournament_id')
      .select('tournaments.tournament_id')
      .where('entrants.person_id', '=', personId)
      .where('tournaments.organization_id', '=', organization.organizationId)
      .where('tournaments.status', '!=', 'draft')
      .where((eb) =>
        eb.or([
          eb('tournaments.includes_minors', '=', false),
          eb('tournaments.show_youth_profiles', '=', true),
        ]),
      )
      .limit(1)
      .executeTakeFirst();
    if (!publicTeamEntry && !publicIndividualEntry) {
      throw new NotFoundException('No public photo for this person', {
        errorCode: 'identity-media-not-found',
      });
    }
    return streamStoredObject(this.db, this.storage, person.photoObjectId, reply);
  }

  @Patch('nationality')
  @SecurityPlaneTag('admin-control')
  @RequireOrganizationCapability('org.manage-persons')
  @ApiBearerAuth()
  @ApiOperation({ summary: "Set or clear a person's nationality" })
  @ApiOkResponse({ type: PersonNationalityResponse })
  async setNationality(
    @Param('organizationAlias') organizationAlias: string,
    @Param('personId') personId: string,
    @Body() body: SetPersonNationalityRequest,
    @Req() request: RequestWithSubject,
  ): Promise<PersonNationalityResponse> {
    const organizationId = await resolveAdminOrganization(this.db, organizationAlias, request);
    const person = await new PersonRepository(this.db).findPerson(personId);
    if (!person || person.organizationId !== organizationId) {
      throw new NotFoundException(`No person "${personId}" in this organization`, {
        errorCode: 'identity-media-not-found',
      });
    }

    const updated = await withTransaction(this.db, (uow) =>
      new PersonRepository(this.db).setNationality(uow, {
        personId,
        organizationId,
        nationality: body.nationality ?? null,
        actor: actorOf(request),
        authorizationContext: 'copalibre.control',
      }),
    );
    return { personId: updated.personId, nationality: updated.nationality ?? null };
  }

  @Patch('public-visibility')
  @SecurityPlaneTag('admin-control')
  @RequireOrganizationCapability('org.manage-persons')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set whether a person is hidden from public pages' })
  @ApiOkResponse({ type: PersonPublicVisibilityResponse })
  async setPublicVisibility(
    @Param('organizationAlias') organizationAlias: string,
    @Param('personId') personId: string,
    @Body() body: SetPersonPublicVisibilityRequest,
    @Req() request: RequestWithSubject,
  ): Promise<PersonPublicVisibilityResponse> {
    const organizationId = await resolveAdminOrganization(this.db, organizationAlias, request);
    const person = await new PersonRepository(this.db).findPerson(personId);
    if (!person || person.organizationId !== organizationId) {
      throw new NotFoundException(`No person "${personId}" in this organization`, {
        errorCode: 'identity-media-not-found',
      });
    }

    const updated = await withTransaction(this.db, (uow) =>
      new PersonRepository(this.db).setHiddenFromPublic(uow, {
        personId,
        organizationId,
        hiddenFromPublic: body.hiddenFromPublic,
        actor: actorOf(request),
        authorizationContext: (request.subject?.scopes ?? []).join(' '),
      }),
    );
    return {
      personId: updated.personId,
      hiddenFromPublic: updated.hiddenFromPublic ?? false,
    };
  }
}

@ApiTags('clubs')
@Controller('organizations/:organizationAlias/clubs/:clubId')
export class ClubMediaController {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorageAdapter,
  ) {}

  @Post('emblem')
  @Throttle({ default: { limit: RESOURCE_THROTTLE_LIMIT, ttl: RESOURCE_THROTTLE_TTL_MS } })
  @SharedThrottle()
  @SecurityPlaneTag('admin-control')
  @RequireOrganizationCapability('org.manage-clubs')
  @ApiBearerAuth()
  @ApiOperation({ summary: "Upload a club's emblem (must be exactly 410×512px, ±1%)" })
  @ApiCreatedResponse({ type: UploadImageResponse })
  async uploadEmblem(
    @Param('organizationAlias') organizationAlias: string,
    @Param('clubId') clubId: string,
    @Body() body: UploadImageRequest,
    @Req() request: RequestWithSubject,
  ): Promise<UploadImageResponse> {
    const organizationId = await resolveAdminOrganization(this.db, organizationAlias, request);
    const club = await new EnrollmentRepository(this.db).findClub(clubId);
    if (!club || club.organizationId !== organizationId) {
      throw new NotFoundException(`No club "${clubId}" in this organization`, {
        errorCode: 'identity-media-not-found',
      });
    }
    enforcePolicy({
      plane: 'admin-control',
      subject: request.subject,
      resource: { organizationId, ownerClubId: clubId },
    });

    const { bytes, contentType, name } = await decodeImage(body);
    const reference = await this.storage.put(
      `${organizationId}/clubs/${clubId}/${newId()}-${name}`,
      bytes,
      contentType,
    );
    const actor = actorOf(request);

    const objectId = await persistUploadWithRollback(
      this.db,
      this.storage,
      {
        organizationId,
        storageKey: reference.key,
        contentType,
        sizeBytes: bytes.length,
        actor,
        previousObjectId: club.emblemObjectId,
      },
      async (uow, newObjectId) => {
        await new EnrollmentRepository(this.db).updateClub(uow, {
          clubId,
          organizationId,
          emblemObjectId: newObjectId,
          actor,
          authorizationContext: 'copalibre.control',
        });
      },
    );

    return { objectId };
  }

  @Get('emblem')
  @SecurityPlaneTag('public-read')
  @ApiOperation({ summary: "Stream a club's emblem, once it has passed validation" })
  @EmblemWidthQuery()
  @ApiOkResponse({ description: 'Image bytes', schema: { type: 'string', format: 'binary' } })
  async serveEmblem(
    @Param('organizationAlias') organizationAlias: string,
    @Param('clubId') clubId: string,
    @Query('width') width: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<Buffer | undefined> {
    const renditionWidth = parseEmblemWidth(width);
    const organization = await new OrganizationRepository(this.db).findByAlias(organizationAlias);
    if (!organization) {
      throw new NotFoundException(`No organization with alias "${organizationAlias}"`, {
        errorCode: 'identity-media-not-found',
      });
    }
    const club = await new EnrollmentRepository(this.db).findClub(clubId);
    if (!club || club.organizationId !== organization.organizationId || !club.emblemObjectId)
      throw new NotFoundException('No emblem for this club', {
        errorCode: 'identity-media-not-found',
      });
    return streamEmblem(this.db, this.storage, club.emblemObjectId, renditionWidth, reply);
  }
}

@ApiTags('organizations')
@Controller('organizations/:organizationAlias')
export class OrganizationMediaController {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorageAdapter,
  ) {}

  @Post('emblem')
  @Throttle({ default: { limit: RESOURCE_THROTTLE_LIMIT, ttl: RESOURCE_THROTTLE_TTL_MS } })
  @SharedThrottle()
  @SecurityPlaneTag('admin-control')
  @RequireOrganizationCapability('org.manage-settings')
  @ApiBearerAuth()
  @ApiOperation({ summary: "Upload an organization's emblem (must be exactly 410×512px, ±1%)" })
  @ApiCreatedResponse({ type: UploadImageResponse })
  async uploadEmblem(
    @Param('organizationAlias') organizationAlias: string,
    @Body() body: UploadImageRequest,
    @Req() request: RequestWithSubject,
  ): Promise<UploadImageResponse> {
    const organizationId = await resolveAdminOrganization(this.db, organizationAlias, request);
    const organization = await new OrganizationRepository(this.db).findById(organizationId);

    const { bytes, contentType, name } = await decodeImage(body);
    const reference = await this.storage.put(
      `${organizationId}/emblem/${newId()}-${name}`,
      bytes,
      contentType,
    );
    const actor = actorOf(request);

    const objectId = await persistUploadWithRollback(
      this.db,
      this.storage,
      {
        organizationId,
        storageKey: reference.key,
        contentType,
        sizeBytes: bytes.length,
        actor,
        previousObjectId: organization?.emblemObjectId,
      },
      async (uow, newObjectId) => {
        await new OrganizationRepository(this.db).updateSettings(uow, organizationId, {
          emblemObjectId: newObjectId,
          actor,
          authorizationContext: 'copalibre.control',
        });
      },
    );

    return { objectId };
  }

  @Get('emblem')
  @SecurityPlaneTag('public-read')
  @ApiOperation({ summary: "Stream an organization's emblem, once it has passed validation" })
  @EmblemWidthQuery()
  @ApiOkResponse({ description: 'Image bytes', schema: { type: 'string', format: 'binary' } })
  async serveEmblem(
    @Param('organizationAlias') organizationAlias: string,
    @Query('width') width: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<Buffer | undefined> {
    const renditionWidth = parseEmblemWidth(width);
    const organization = await new OrganizationRepository(this.db).findByAlias(organizationAlias);
    if (!organization) {
      throw new NotFoundException(`No organization with alias "${organizationAlias}"`, {
        errorCode: 'identity-media-not-found',
      });
    }
    if (!organization.emblemObjectId)
      throw new NotFoundException('No emblem for this organization', {
        errorCode: 'identity-media-not-found',
      });
    return streamEmblem(this.db, this.storage, organization.emblemObjectId, renditionWidth, reply);
  }
}

@ApiTags('tournaments')
@Controller('organizations/:organizationAlias/tournaments/:tournamentAlias')
export class TournamentMediaController {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    @Inject(OBJECT_STORAGE) private readonly storage: ObjectStorageAdapter,
  ) {}

  @Get('persons/:personId/photo')
  @SecurityPlaneTag('public-read')
  @ApiOperation({ summary: "Stream a player's photo when public tournament settings allow it" })
  @ApiOkResponse({ description: 'Image bytes', schema: { type: 'string', format: 'binary' } })
  async servePublicPersonPhoto(
    @Param('organizationAlias') organizationAlias: string,
    @Param('tournamentAlias') tournamentAlias: string,
    @Param('personId') personId: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<Buffer | undefined> {
    const tournament = await new TournamentRepository(this.db).findByScopedAlias(
      organizationAlias,
      tournamentAlias,
    );
    if (
      !tournament ||
      tournament.status === 'draft' ||
      (tournament.includesMinors === true && tournament.showYouthProfiles !== true)
    ) {
      throw new NotFoundException('No public photo in this tournament', {
        errorCode: 'identity-media-not-found',
      });
    }
    const person = await new PersonRepository(this.db).findPerson(personId);
    if (
      !person ||
      person.organizationId !== tournament.organizationId ||
      person.hiddenFromPublic === true ||
      !person.photoObjectId ||
      !(await isPersonInTournament(this.db, tournament.tournamentId, personId))
    ) {
      throw new NotFoundException('No public photo in this tournament', {
        errorCode: 'identity-media-not-found',
      });
    }
    return streamStoredObject(this.db, this.storage, person.photoObjectId, reply);
  }

  @Post('emblem')
  @Throttle({ default: { limit: RESOURCE_THROTTLE_LIMIT, ttl: RESOURCE_THROTTLE_TTL_MS } })
  @SharedThrottle()
  @SecurityPlaneTag('admin-control')
  @RequireOrganizationCapability('org.manage-tournament-lifecycle')
  @ApiBearerAuth()
  @ApiOperation({ summary: "Upload a tournament's emblem (must be exactly 410×512px, ±1%)" })
  @ApiCreatedResponse({ type: UploadImageResponse })
  async uploadEmblem(
    @Param('organizationAlias') organizationAlias: string,
    @Param('tournamentAlias') tournamentAlias: string,
    @Body() body: UploadImageRequest,
    @Req() request: RequestWithSubject,
  ): Promise<UploadImageResponse> {
    const organizationId = await resolveAdminOrganization(this.db, organizationAlias, request);
    const tournament = await resolveTournament(
      this.db,
      organizationId,
      organizationAlias,
      tournamentAlias,
    );
    if (!tournament) {
      throw new NotFoundException(`No tournament "${tournamentAlias}" in this organization`, {
        errorCode: 'identity-media-not-found',
      });
    }
    enforcePolicy({
      plane: 'admin-control',
      subject: request.subject,
      resource: { organizationId, ownerTournamentId: tournament.tournamentId },
    });

    const { bytes, contentType, name } = await decodeImage(body);
    const reference = await this.storage.put(
      `${organizationId}/tournaments/${tournament.tournamentId}/${newId()}-${name}`,
      bytes,
      contentType,
    );
    const actor = actorOf(request);

    const objectId = await persistUploadWithRollback(
      this.db,
      this.storage,
      {
        organizationId,
        storageKey: reference.key,
        contentType,
        sizeBytes: bytes.length,
        actor,
        previousObjectId: tournament.emblemObjectId,
      },
      async (uow, newObjectId) => {
        await new TournamentRepository(this.db).updateEmblem(uow, {
          tournamentId: tournament.tournamentId,
          organizationId,
          emblemObjectId: newObjectId,
          actor,
          authorizationContext: 'copalibre.control',
        });
      },
    );

    return { objectId };
  }

  @Get('emblem')
  @SecurityPlaneTag('public-read')
  @ApiOperation({ summary: "Stream a tournament's emblem, once it has passed validation" })
  @EmblemWidthQuery()
  @ApiOkResponse({ description: 'Image bytes', schema: { type: 'string', format: 'binary' } })
  async serveEmblem(
    @Param('organizationAlias') organizationAlias: string,
    @Param('tournamentAlias') tournamentAlias: string,
    @Query('width') width: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<Buffer | undefined> {
    const renditionWidth = parseEmblemWidth(width);
    const organization = await new OrganizationRepository(this.db).findByAlias(organizationAlias);
    const organizationId = organization?.organizationId;
    const tournament = organizationId
      ? await resolveTournament(this.db, organizationId, organizationAlias, tournamentAlias)
      : undefined;
    if (!tournament?.emblemObjectId) {
      throw new NotFoundException('No emblem for this tournament', {
        errorCode: 'identity-media-not-found',
      });
    }
    return streamEmblem(this.db, this.storage, tournament.emblemObjectId, renditionWidth, reply);
  }

  @Delete('emblem')
  @SecurityPlaneTag('admin-control')
  @RequireOrganizationCapability('org.manage-tournament-lifecycle')
  @ApiBearerAuth()
  @ApiOperation({ summary: "Delete a tournament's emblem" })
  @ApiOkResponse({ type: DeleteEmblemResponse, description: 'Tournament emblem removed' })
  async deleteEmblem(
    @Param('organizationAlias') organizationAlias: string,
    @Param('tournamentAlias') tournamentAlias: string,
    @Req() request: RequestWithSubject,
  ): Promise<DeleteEmblemResponse> {
    const organizationId = await resolveAdminOrganization(this.db, organizationAlias, request);
    const tournament = await resolveTournament(
      this.db,
      organizationId,
      organizationAlias,
      tournamentAlias,
    );
    if (!tournament) {
      throw new NotFoundException(`No tournament "${tournamentAlias}" in this organization`, {
        errorCode: 'identity-media-not-found',
      });
    }
    enforcePolicy({
      plane: 'admin-control',
      subject: request.subject,
      resource: { organizationId, ownerTournamentId: tournament.tournamentId },
    });

    if (!tournament.emblemObjectId) {
      throw new NotFoundException('No emblem for this tournament', {
        errorCode: 'identity-media-not-found',
      });
    }

    const previousObjectId = tournament.emblemObjectId;
    const actor = actorOf(request);

    const deletedStorageKey = await withTransaction(this.db, async (uow) => {
      await new TournamentRepository(this.db).updateEmblem(uow, {
        tournamentId: tournament.tournamentId,
        organizationId,
        emblemObjectId: null,
        actor,
        authorizationContext: 'copalibre.control',
      });
      const metadata = await new ObjectMetadataRepository(this.db).findById(previousObjectId);
      if (metadata) {
        const deleted = await new ObjectMetadataRepository(this.db).delete(uow, previousObjectId, {
          organizationId,
          actor,
          authorizationContext: 'copalibre.control',
        });
        return deleted.storageKey;
      }
      return undefined;
    });

    if (deletedStorageKey) {
      await deleteStoredObjectWithRenditions(this.storage, deletedStorageKey);
    }

    return { ok: true };
  }
}
