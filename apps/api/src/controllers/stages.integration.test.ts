import { Module, type INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, Reflector } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { ApiExceptionFilter } from '../http/error-contract.js';
import { createApiValidationPipe } from '../http/validation.js';
import { Test } from '@nestjs/testing';
import type { DisciplineDescriptor } from '@copalibre/domain';
import {
  CompetitionRepository,
  EnrollmentRepository,
  OrganizationRepository,
  ScheduleRepository,
  TournamentRepository,
  newId,
  withTransaction,
} from '@copalibre/persistence';
import { createMigratedDatabase } from '../../../../packages/persistence/src/test-support/scratch-database.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthenticatedSubject } from '../auth/request-context.js';
import { TokenVerifier } from '../auth/token-verifier.js';
import { DATABASE } from '../database.token.js';
import { SeedingController } from './seeding.controller.js';
import { StagesController } from './stages.controller.js';
import { TournamentsController } from './tournaments.controller.js';
import { applyApiPathPrefix } from '../http/api-path-prefix.js';

/**
 * Stage creation through the real HTTP stack.
 *
 * The proof that matters here is end-to-end: an operator with only accepted
 * registrations and no stage yet can reach a real generated bracket entirely through
 * the product's own HTTP API — `POST .../stages` (this change) followed by the
 * already-existing `POST .../stages/:n/seeding` (fixed by this change to work on a
 * stage's first seed, not just a reseed). Everything else here (defaults, conflicts,
 * format validation) is the surrounding contract that endpoint needs to be usable at all.
 */

const AUDIT = { actor: 'user:seed', authorizationContext: 'seed' } as const;

const SUBJECT: AuthenticatedSubject = {
  subjectId: 'organizer-1',
  organizationId: 'ORG_1',
  scopes: ['copalibre.control'],
};

class FakeTokenVerifier {
  constructor(private readonly organizationId: () => string) {}

  verify(token: string): Promise<AuthenticatedSubject> {
    if (token === 'organizer') {
      return Promise.resolve({ ...SUBJECT, organizationId: this.organizationId() });
    }
    // A validly-signed token scoped to a different organization — proves
    // `resolveTournament`'s `enforcePolicy` check, not just token validity.
    if (token === 'outsider') {
      return Promise.resolve({
        ...SUBJECT,
        organizationId: '01890000-0000-7000-8000-0000000000ff',
      });
    }
    return Promise.reject(new Error('unknown token'));
  }
}

/** Only round-robin declared, so a single-elimination request can be proven refused. */
function descriptor(): DisciplineDescriptor {
  return {
    descriptorId: '01890000-0000-7000-8000-0000000066a1',
    version: '1.0.0',
    name: 'Liga de prueba',
    attribution: { author: 'CopaLibre', licence: 'AGPL-3.0-only' },
    participantTypes: ['team'],
    rosterConstraints: { minPlayers: 1, maxPlayers: 11 },
    segmentTypes: [],
    eventDefinitions: [],
    statistics: [{ code: 'points', label: 'Puntos', aggregation: 'sum' }],
    scoringInputs: [],
    // 'free-for-all' is declared alongside 'round-robin' so a series-on-placement
    // refusal can be proven without a second descriptor fixture.
    availableFormats: ['round-robin', 'free-for-all', 'swiss', 'single-elimination'],
    notificationRuleCapabilities: [],
    winCondition: {},
    defaults: {},
    fieldPolicies: {
      format: { permission: { kind: 'replaced' }, mutationClass: 'requires_rebuild' },
      'series.span': { permission: { kind: 'replaced' }, mutationClass: 'requires_rebuild' },
      'series.resolutionClass': {
        permission: { kind: 'replaced' },
        mutationClass: 'blocked_after_results',
      },
      'series.neutralGround': {
        permission: { kind: 'replaced' },
        mutationClass: 'requires_rebuild',
      },
    },
  } as unknown as DisciplineDescriptor;
}

describe('stage creation routes (integration)', () => {
  let app: INestApplication;
  let scratch: Awaited<ReturnType<typeof createMigratedDatabase>>;
  let organizationId = '';
  let tournamentId = '';
  const organizationAlias = 'club-atenas';
  const tournamentAlias = 'apertura-0066';
  const acceptedEntrantIds: string[] = [];
  let pendingEntrantId = '';

  beforeAll(async () => {
    scratch = await createMigratedDatabase('stages');

    @Module({
      controllers: [StagesController, SeedingController, TournamentsController],
      providers: [
        { provide: DATABASE, useValue: scratch.db },
        { provide: TokenVerifier, useValue: new FakeTokenVerifier(() => organizationId) },
        { provide: APP_FILTER, useClass: ApiExceptionFilter },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        Reflector,
      ],
    })
    class TestModule {}

    const moduleRef = await Test.createTestingModule({ imports: [TestModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    applyApiPathPrefix(app);
    app.useGlobalPipes(createApiValidationPipe());
    await app.init();
    await (app as NestFastifyApplication).getHttpAdapter().getInstance().ready();

    const organization = await withTransaction(scratch.db, (uow) =>
      new OrganizationRepository(scratch.db).create(uow, {
        alias: organizationAlias,
        name: 'Club Atenas',
        ...AUDIT,
      }),
    );
    organizationId = organization.organizationId;

    const tournaments = new TournamentRepository(scratch.db);
    const enrollment = new EnrollmentRepository(scratch.db);
    const discipline = descriptor();

    await withTransaction(scratch.db, async (uow) => {
      await tournaments.saveDescriptor(uow, discipline, { organizationId, ...AUDIT });
      const tournament = await tournaments.create(uow, {
        organizationId,
        alias: tournamentAlias,
        name: 'Apertura 0066',
        descriptor: discipline,
        ...AUDIT,
      });
      tournamentId = tournament.tournamentId;
      await tournaments.createRuleset(uow, {
        tournamentId: tournament.tournamentId,
        organizationId,
        descriptor: discipline,
        overrides: { format: 'round-robin' },
        ...AUDIT,
      });

      for (const name of ['Talleres', 'Independiente', 'Gimnasia']) {
        const team = await enrollment.createTeam(uow, { organizationId, name, ...AUDIT });
        const entrant = await enrollment.registerEntrant(uow, {
          tournamentId: tournament.tournamentId,
          entrantRef: { kind: 'team', teamId: team.teamId },
          organizationId,
          ...AUDIT,
        });
        acceptedEntrantIds.push(entrant.entrantId);
      }

      // Left 'pending' deliberately: proves the endpoint's default entrant pool is
      // accepted-only, not every registration.
      const pendingTeam = await enrollment.createTeam(uow, {
        organizationId,
        name: 'Maipú',
        ...AUDIT,
      });
      const pendingEntrant = await enrollment.registerEntrant(uow, {
        tournamentId: tournament.tournamentId,
        entrantRef: { kind: 'team', teamId: pendingTeam.teamId },
        organizationId,
        ...AUDIT,
      });
      pendingEntrantId = pendingEntrant.entrantId;
    });

    // `setEntrantStatus` re-reads the entrant through the pool to build its audit
    // "previous state", so the registering transaction must commit first — the same
    // two-transaction shape `standings.integration.test.ts` uses before `recordResult`.
    for (const entrantId of acceptedEntrantIds) {
      await withTransaction(scratch.db, (uow) =>
        enrollment.setEntrantStatus(uow, {
          entrantId,
          status: 'accepted',
          organizationId,
          ...AUDIT,
        }),
      );
    }
  });

  afterAll(async () => {
    await app?.close();
    await scratch?.drop();
  });

  function request(options: {
    method: 'GET' | 'POST' | 'DELETE';
    url: string;
    token?: string;
    payload?: unknown;
  }) {
    return (app as NestFastifyApplication).inject({
      method: options.method,
      url: options.url,
      headers: options.token ? { authorization: `Bearer ${options.token}` } : {},
      payload: options.payload as never,
    });
  }

  const base = `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/stages`;

  it('creates stage 1 from accepted registrations with defaulted number, name and format', async () => {
    const response = await request({ method: 'POST', url: base, token: 'organizer', payload: {} });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body).toMatchObject({ number: 1, name: 'Stage 1', format: 'round-robin' });
    expect(typeof body.stageId).toBe('string');
    expect(typeof body.seasonId).toBe('string');
    // Declaring no series is the default and stays untouched — no
    // `series` key at all, and no stage_configuration row is written for it.
    expect(body.series).toBeUndefined();
    const row = await scratch.db
      .selectFrom('stages')
      .select('stage_configuration_id')
      .where('stage_id', '=', body.stageId)
      .executeTakeFirstOrThrow();
    expect(row.stage_configuration_id).toBeNull();
  });

  it('creates the next stage as the sequential default number', async () => {
    const response = await request({ method: 'POST', url: base, token: 'organizer', payload: {} });

    expect(response.statusCode).toBe(201);
    expect(response.json().number).toBe(2);
  });

  it('refuses creating a stage number that already exists', async () => {
    const response = await request({
      method: 'POST',
      url: base,
      token: 'organizer',
      payload: { number: 1 },
    });

    expect(response.statusCode).toBe(409);

    const stages = await new CompetitionRepository(scratch.db).listStagesOfTournament(tournamentId);
    expect(stages).toHaveLength(2);
  });

  it('refuses a format the tournament’s discipline does not support', async () => {
    const response = await request({
      method: 'POST',
      url: base,
      token: 'organizer',
      payload: { format: 'double-elimination' },
    });

    expect(response.statusCode).toBe(400);
  });

  it('400s a stage whose number is not an integer, before reaching the controller', async () => {
    const response = await request({
      method: 'POST',
      url: base,
      token: 'organizer',
      payload: { number: 'primera' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('rejects an extra undocumented property with 400 when creating a stage', async () => {
    const before = await new CompetitionRepository(scratch.db).listStagesOfTournament(tournamentId);
    const response = await request({
      method: 'POST',
      url: base,
      token: 'organizer',
      payload: { unexpectedField: 'dropped' },
    });
    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.errorCode).toBe('bad-request');
    expect(body.message).toContain('property unexpectedField should not exist');
    const after = await new CompetitionRepository(scratch.db).listStagesOfTournament(tournamentId);
    expect(after).toHaveLength(before.length);
  });

  it('404s a fixtures listing for a stage number that does not exist', async () => {
    const response = await request({
      method: 'GET',
      url: `${base}/999/fixtures`,
      token: 'organizer',
    });
    expect(response.statusCode).toBe(404);
  });

  it('401s without a token and 403s a token scoped to another organization', async () => {
    const noToken = await request({ method: 'POST', url: base, payload: {} });
    expect(noToken.statusCode).toBe(401);

    const wrongOrg = await request({ method: 'POST', url: base, token: 'outsider', payload: {} });
    expect(wrongOrg.statusCode).toBe(403);
  });

  it(
    'creates a stage from accepted registrations through to a real generated bracket, ' +
      'queryable via the existing GET seeding endpoint',
    async () => {
      const created = await request({
        method: 'POST',
        url: base,
        token: 'organizer',
        payload: { name: 'Fase E2E' },
      });
      expect(created.statusCode).toBe(201);
      const { stageId, number: stageNumber } = created.json();
      const seedingUrl = `${base}/${stageNumber}/seeding`;

      // The chicken-and-egg fix: a stage with no fixtures yet still serves a real
      // default seed order (accepted registrations, registration order) and a
      // structural bracket preview, not an empty one.
      const preview = await request({ method: 'GET', url: seedingUrl, token: 'organizer' });
      expect(preview.statusCode).toBe(200);
      const previewBody = preview.json();
      expect(
        [...previewBody.seeds].map((seed: { entrantId: string }) => seed.entrantId).sort(),
      ).toEqual([...acceptedEntrantIds].sort());
      expect(
        previewBody.seeds.some(
          (seed: { entrantId: string }) => seed.entrantId === pendingEntrantId,
        ),
      ).toBe(false);
      expect(previewBody.zones[0].matches.length).toBeGreaterThan(0);
      expect(previewBody.hasRecordedResults).toBe(false);

      const publish = await request({
        method: 'POST',
        url: seedingUrl,
        token: 'organizer',
        payload: { seeds: previewBody.seeds },
      });
      expect(publish.statusCode).toBe(200);
      expect(publish.json()).toMatchObject({ mutationClass: 'safe', persisted: true });

      // Real rows, not a preview: the fixtures this endpoint's own seeding step wrote.
      const fixtures = await scratch.db
        .selectFrom('fixtures')
        .select(['home_entrant_id', 'away_entrant_id'])
        .where('stage_id', '=', stageId)
        .execute();
      expect(fixtures.length).toBeGreaterThan(0);
      for (const fixture of fixtures) {
        expect(acceptedEntrantIds).toContain(fixture.home_entrant_id);
      }

      // The schedule builder's own read: real fixture ids, distinct from the
      // bracket graph's node ids, resolvable from the stage number alone.
      const fixturesResponse = await request({
        method: 'GET',
        url: `${base}/${stageNumber}/fixtures`,
        token: 'organizer',
      });
      expect(fixturesResponse.statusCode).toBe(200);
      const fixturesBody = fixturesResponse.json();
      expect(fixturesBody.stageId).toBe(stageId);
      expect(fixturesBody.fixtures.length).toBe(fixtures.length);
      for (const fixture of fixturesBody.fixtures) {
        expect(typeof fixture.fixtureId).toBe('string');
        expect(acceptedEntrantIds).toContain(fixture.homeEntrantId);
      }

      const after = await request({ method: 'GET', url: seedingUrl, token: 'organizer' });
      expect(after.statusCode).toBe(200);
      const afterBody = after.json();
      expect(afterBody.zones[0].matches.length).toBeGreaterThan(0);
      expect(
        afterBody.zones[0].matches.some(
          (match: { status: string }) => match.status === 'scheduled',
        ),
      ).toBe(true);
    },
  );

  it('lists this tournament’s stages with each one’s seeded state', async () => {
    const response = await request({ method: 'GET', url: base, token: 'organizer' });

    expect(response.statusCode).toBe(200);
    const stages = response.json() as Array<{
      number: number;
      name: string;
      seeded: boolean;
      availableFormats?: string[];
      formatDescriptions?: Record<string, unknown>;
    }>;
    expect(stages.length).toBeGreaterThanOrEqual(2);

    const seededStage = stages.find((stage) => stage.name === 'Fase E2E');
    expect(seededStage?.seeded).toBe(true);

    const unseededStage = stages.find((stage) => stage.name !== 'Fase E2E');
    expect(unseededStage?.seeded).toBe(false);

    // `availableFormats` comes from the tournament's own discipline
    // (`descriptor()` above declares no `formatDescriptions`, so that field
    // stays absent — the "discipline declares none" half of the contract).
    expect(unseededStage?.availableFormats).toEqual(
      expect.arrayContaining(['round-robin', 'free-for-all', 'swiss', 'single-elimination']),
    );
    expect(unseededStage?.formatDescriptions).toBeUndefined();
  });

  it('computes grouped resolvedMatches, totalMatches, unscheduledMatches, and qualificationPending across multi-stage tournaments', async () => {
    const opsTournamentAlias = 'apertura-0066-ops';
    const opsBase = `/api/organizations/${organizationAlias}/tournaments/${opsTournamentAlias}/stages`;
    const competition = new CompetitionRepository(scratch.db);
    const enrollments = new EnrollmentRepository(scratch.db);

    const setup = await withTransaction(scratch.db, async (uow) => {
      const tournament = await new TournamentRepository(scratch.db).create(uow, {
        organizationId,
        alias: opsTournamentAlias,
        name: 'Apertura Ops',
        descriptor: descriptor(),
        ...AUDIT,
      });
      await new TournamentRepository(scratch.db).createRuleset(uow, {
        tournamentId: tournament.tournamentId,
        organizationId,
        descriptor: descriptor(),
        overrides: { format: 'round-robin' },
        ...AUDIT,
      });
      const season = await competition.createSeason(uow, {
        tournamentId: tournament.tournamentId,
        organizationId,
        name: '2026',
        ordinal: 1,
        ...AUDIT,
      });
      const stage1 = await competition.createStage(uow, {
        seasonId: season.seasonId,
        organizationId,
        number: 1,
        name: 'Grupos',
        format: 'round-robin',
        ...AUDIT,
      });
      const stage2 = await competition.createStage(uow, {
        seasonId: season.seasonId,
        organizationId,
        number: 2,
        name: 'Playoffs',
        format: 'single-elimination',
        ...AUDIT,
      });
      const zone1 = await competition.createZone(uow, {
        stageId: stage1.stageId,
        organizationId,
        number: 1,
        name: 'Zona A',
        ...AUDIT,
      });
      const teamAEntity = await enrollments.createTeam(uow, {
        organizationId,
        name: 'Ops Team A',
        ...AUDIT,
      });
      const teamBEntity = await enrollments.createTeam(uow, {
        organizationId,
        name: 'Ops Team B',
        ...AUDIT,
      });
      const teamA = await enrollments.registerEntrant(uow, {
        tournamentId: tournament.tournamentId,
        entrantRef: { kind: 'team', teamId: teamAEntity.teamId },
        organizationId,
        ...AUDIT,
      });
      const teamB = await enrollments.registerEntrant(uow, {
        tournamentId: tournament.tournamentId,
        entrantRef: { kind: 'team', teamId: teamBEntity.teamId },
        organizationId,
        ...AUDIT,
      });
      const promotionPlan = await competition.createPromotionPlan(uow, {
        zoneId: zone1.zoneId,
        nextStageId: stage2.stageId,
        plan: { bands: [{ count: 1, label: 'Final' }] },
        ...AUDIT,
        organizationId,
      });
      const [fixture] = await competition.createFixtures(uow, {
        stageId: stage1.stageId,
        organizationId,
        fixtures: [
          {
            round: 1,
            zoneId: zone1.zoneId,
            homeEntrantId: teamA.entrantId,
            awayEntrantId: teamB.entrantId,
          },
        ],
        ...AUDIT,
      });
      const matches = await competition.listMatchesForStage(stage1.stageId, uow);
      const matchId = matches[0]?.matchId;
      if (!matchId) throw new Error('Expected stage 1 match');
      return {
        stage1Id: stage1.stageId,
        stage2Id: stage2.stageId,
        teamAId: teamA.entrantId,
        teamBId: teamB.entrantId,
        fixtureId: fixture?.fixtureId,
        matchId,
        promotionPlanId: promotionPlan.promotionPlanId,
      };
    });

    // 1. Seeded stage 1 with 1 unscheduled unresolved match; unseeded stage 2 waiting on stage 1.
    const beforeSchedule = await request({ method: 'GET', url: opsBase, token: 'organizer' });
    expect(beforeSchedule.statusCode).toBe(200);
    expect(beforeSchedule.json()).toMatchObject([
      {
        number: 1,
        seeded: true,
        resolvedMatches: 0,
        totalMatches: 1,
        unscheduledMatches: 1,
        qualificationPending: false,
      },
      {
        number: 2,
        seeded: false,
        resolvedMatches: 0,
        totalMatches: 0,
        unscheduledMatches: 0,
        qualificationPending: false,
      },
    ]);

    // 2. Assign and publish schedule slot -> unscheduledMatches drops to 0.
    const venue = await withTransaction(scratch.db, (uow) =>
      new ScheduleRepository(scratch.db).createVenue(uow, {
        organizationId,
        alias: `cancha-ops-${newId()}`,
        name: 'Cancha Ops',
        concurrentCapacity: 1,
        ...AUDIT,
      }),
    );
    const scheduleId = newId();
    await scratch.db
      .insertInto('schedules')
      .values({
        schedule_id: scheduleId,
        organization_id: organizationId,
        name: 'Jornada Ops',
        starts_at: String(Date.now()),
        ends_at: String(Date.now() + 3_600_000),
        slot_minutes: 60,
        turnaround_minutes: 15,
        created_at: new Date(),
      })
      .execute();
    const slotId = newId();
    await scratch.db
      .insertInto('schedule_slots')
      .values({
        slot_id: slotId,
        schedule_id: scheduleId,
        venue_id: venue.venueId,
        starts_at: String(Date.now()),
        created_at: new Date(),
      })
      .execute();
    await scratch.db
      .insertInto('match_schedule_assignments')
      .values({ match_id: setup.matchId, slot_id: slotId, published: true, created_at: new Date() })
      .execute();

    const afterSchedule = await request({ method: 'GET', url: opsBase, token: 'organizer' });
    expect(afterSchedule.statusCode).toBe(200);
    expect(afterSchedule.json()[0]).toMatchObject({
      number: 1,
      resolvedMatches: 0,
      totalMatches: 1,
      unscheduledMatches: 0,
    });

    // 3. Finalize stage 1 match -> stage 1 resolved 1/1 and stage 2 qualificationPending becomes true.
    await withTransaction(scratch.db, (uow) =>
      competition.recordResult(uow, {
        matchId: setup.matchId,
        result: {
          sides: [
            { entrantId: setup.teamAId, statistics: { points: 3 } },
            { entrantId: setup.teamBId, statistics: { points: 1 } },
          ],
          winnerEntrantId: setup.teamAId,
          recordedAt: new Date().toISOString(),
        },
        organizationId,
        ...AUDIT,
      }),
    );

    const afterFinalize = await request({ method: 'GET', url: opsBase, token: 'organizer' });
    expect(afterFinalize.statusCode).toBe(200);
    expect(afterFinalize.json()).toMatchObject([
      {
        number: 1,
        seeded: true,
        resolvedMatches: 1,
        totalMatches: 1,
        unscheduledMatches: 0,
        qualificationPending: false,
      },
      {
        number: 2,
        seeded: false,
        resolvedMatches: 0,
        totalMatches: 0,
        unscheduledMatches: 0,
        qualificationPending: true,
      },
    ]);

    // 4. Confirm promotion plan -> stage 2 qualificationPending clears to false.
    await withTransaction(scratch.db, (uow) =>
      competition.confirmPromotionPlan(uow, {
        promotionPlanId: setup.promotionPlanId,
        resolution: { '1': setup.teamAId },
        organizationId,
        ...AUDIT,
      }),
    );

    const afterConfirm = await request({ method: 'GET', url: opsBase, token: 'organizer' });
    expect(afterConfirm.statusCode).toBe(200);
    expect(afterConfirm.json()[1]).toMatchObject({
      number: 2,
      qualificationPending: false,
    });
  });

  it("exposes the tournament discipline's per-format descriptions, both plain string and localized", async () => {
    const formatTournamentAlias = 'apertura-0066-formatos';
    const discipline: DisciplineDescriptor = {
      ...descriptor(),
      descriptorId: '01890000-0000-7000-8000-0000000066a2',
      version: '1.0.1',
      formatDescriptions: {
        'round-robin': 'Every entrant plays every other entrant once',
        'single-elimination': { en: 'Single elimination bracket', es: 'Eliminación directa' },
      },
    } as unknown as DisciplineDescriptor;

    await withTransaction(scratch.db, async (uow) => {
      await new TournamentRepository(scratch.db).saveDescriptor(uow, discipline, {
        organizationId,
        ...AUDIT,
      });
      const tournament = await new TournamentRepository(scratch.db).create(uow, {
        organizationId,
        alias: formatTournamentAlias,
        name: 'Apertura con formatos',
        descriptor: discipline,
        ...AUDIT,
      });
      await new TournamentRepository(scratch.db).createRuleset(uow, {
        tournamentId: tournament.tournamentId,
        organizationId,
        descriptor: discipline,
        overrides: { format: 'round-robin' },
        ...AUDIT,
      });
    });

    const formatBase = `/api/organizations/${organizationAlias}/tournaments/${formatTournamentAlias}/stages`;
    const created = await request({
      method: 'POST',
      url: formatBase,
      token: 'organizer',
      payload: {},
    });
    expect(created.statusCode).toBe(201);

    const response = await request({ method: 'GET', url: formatBase, token: 'organizer' });
    expect(response.statusCode).toBe(200);
    const [stage] = response.json() as Array<{
      availableFormats?: string[];
      formatDescriptions?: Record<string, unknown>;
    }>;
    expect(stage?.availableFormats).toEqual(
      expect.arrayContaining(['round-robin', 'free-for-all', 'swiss', 'single-elimination']),
    );
    // Passed through byte-identical, unresolved — the API never picks a language.
    expect(stage?.formatDescriptions).toEqual({
      'round-robin': 'Every entrant plays every other entrant once',
      'single-elimination': { en: 'Single elimination bracket', es: 'Eliminación directa' },
    });
  });

  it(
    'a stage with no accepted registrations still refuses seeding rather than fabricating an ' +
      'entrant pool',
    async () => {
      const emptyTournamentAlias = 'clausura-0066-vacio';
      const discipline = descriptor();
      await withTransaction(scratch.db, async (uow) => {
        const tournament = await new TournamentRepository(scratch.db).create(uow, {
          organizationId,
          alias: emptyTournamentAlias,
          name: 'Clausura sin inscriptos',
          descriptor: discipline,
          ...AUDIT,
        });
        await new TournamentRepository(scratch.db).createRuleset(uow, {
          tournamentId: tournament.tournamentId,
          organizationId,
          descriptor: discipline,
          overrides: { format: 'round-robin' },
          ...AUDIT,
        });
      });

      const emptyBase = `/api/organizations/${organizationAlias}/tournaments/${emptyTournamentAlias}/stages`;
      const created = await request({
        method: 'POST',
        url: emptyBase,
        token: 'organizer',
        payload: {},
      });
      expect(created.statusCode).toBe(201);

      const publish = await request({
        method: 'POST',
        url: `${emptyBase}/1/seeding`,
        token: 'organizer',
        payload: { seeds: [] },
      });
      expect(publish.statusCode).toBe(422);
    },
  );

  describe('series declaration', () => {
    const seriesTournamentAlias = 'apertura-0066-series';
    const seriesBase = `/api/organizations/${organizationAlias}/tournaments/${seriesTournamentAlias}/stages`;
    let seriesTournamentId = '';
    let homeEntrantId = '';
    let awayEntrantId = '';

    beforeAll(async () => {
      const discipline = descriptor();
      const enrollment = new EnrollmentRepository(scratch.db);

      await withTransaction(scratch.db, async (uow) => {
        const tournament = await new TournamentRepository(scratch.db).create(uow, {
          organizationId,
          alias: seriesTournamentAlias,
          name: 'Apertura con series',
          descriptor: discipline,
          ...AUDIT,
        });
        seriesTournamentId = tournament.tournamentId;
        await new TournamentRepository(scratch.db).createRuleset(uow, {
          tournamentId: tournament.tournamentId,
          organizationId,
          descriptor: discipline,
          overrides: { format: 'round-robin' },
          ...AUDIT,
        });

        const boca = await enrollment.createTeam(uow, { organizationId, name: 'Boca', ...AUDIT });
        const bocaEntrant = await enrollment.registerEntrant(uow, {
          tournamentId: tournament.tournamentId,
          entrantRef: { kind: 'team', teamId: boca.teamId },
          organizationId,
          ...AUDIT,
        });
        homeEntrantId = bocaEntrant.entrantId;

        const river = await enrollment.createTeam(uow, { organizationId, name: 'River', ...AUDIT });
        const riverEntrant = await enrollment.registerEntrant(uow, {
          tournamentId: tournament.tournamentId,
          entrantRef: { kind: 'team', teamId: river.teamId },
          organizationId,
          ...AUDIT,
        });
        awayEntrantId = riverEntrant.entrantId;
      });

      for (const entrantId of [homeEntrantId, awayEntrantId]) {
        await withTransaction(scratch.db, (uow) =>
          enrollment.setEntrantStatus(uow, {
            entrantId,
            status: 'accepted',
            organizationId,
            ...AUDIT,
          }),
        );
      }
    });

    it('persists a declared series as stage-configuration overrides and echoes it back', async () => {
      const response = await request({
        method: 'POST',
        url: seriesBase,
        token: 'organizer',
        payload: { series: { span: 5, resolutionClass: 'best-of' } },
      });
      expect(response.statusCode).toBe(201);
      const body = response.json();
      expect(body.series).toEqual({ span: 5, resolutionClass: 'best-of' });

      const row = await scratch.db
        .selectFrom('stages')
        .innerJoin(
          'stage_configurations',
          'stage_configurations.stage_configuration_id',
          'stages.stage_configuration_id',
        )
        .select('stage_configurations.overrides')
        .where('stages.stage_id', '=', body.stageId)
        .executeTakeFirstOrThrow();
      const overrides =
        typeof row.overrides === 'string' ? JSON.parse(row.overrides) : row.overrides;
      expect(overrides).toEqual({ 'series.span': 5, 'series.resolutionClass': 'best-of' });
    });

    it('refuses a series on a placement-format stage before storing anything', async () => {
      const before = await new CompetitionRepository(scratch.db).listStagesOfTournament(
        seriesTournamentId,
      );
      const response = await request({
        method: 'POST',
        url: seriesBase,
        token: 'organizer',
        payload: { format: 'free-for-all', series: { span: 3, resolutionClass: 'best-of' } },
      });
      expect(response.statusCode).toBe(400);
      expect(response.json().message).toContain('two sides');
      const after = await new CompetitionRepository(scratch.db).listStagesOfTournament(
        seriesTournamentId,
      );
      expect(after).toHaveLength(before.length);
    });

    it('refuses an even-span best-of, naming aggregate and points-per-leg', async () => {
      const response = await request({
        method: 'POST',
        url: seriesBase,
        token: 'organizer',
        payload: { series: { span: 4, resolutionClass: 'best-of' } },
      });
      expect(response.statusCode).toBe(400);
      const message = response.json().message as string;
      expect(message).toContain('aggregate');
      expect(message).toContain('points-per-leg');
    });

    it(
      'previews a series mutation’s classification without applying it, and blocks a ' +
        'shortening naming the audited correction workflow once a result exists',
      async () => {
        const created = await request({
          method: 'POST',
          url: seriesBase,
          token: 'organizer',
          payload: { series: { span: 5, resolutionClass: 'best-of' } },
        });
        expect(created.statusCode).toBe(201);
        const { stageId, number: stageNumber } = created.json();
        const previewUrl = `${seriesBase}/${stageNumber}/series/preview`;

        const lengthen = await request({
          method: 'POST',
          url: previewUrl,
          token: 'organizer',
          payload: { span: 7, resolutionClass: 'best-of' },
        });
        expect(lengthen.statusCode).toBe(200);
        const lengthenFields = lengthen.json().fields as {
          field: string;
          mutationClass?: string;
          invalidatedFixtureCount?: number;
          blocked?: boolean;
        }[];
        const spanPreview = lengthenFields.find((f) => f.field === 'series.span');
        expect(spanPreview).toMatchObject({ mutationClass: 'requires_rebuild' });
        // No fixtures generated yet for this stage — nothing to invalidate.
        expect(spanPreview?.invalidatedFixtureCount).toBe(0);
        const classPreview = lengthenFields.find((f) => f.field === 'series.resolutionClass');
        expect(classPreview).toMatchObject({ mutationClass: 'blocked_after_results' });
        expect(classPreview?.blocked).toBeUndefined();

        // Generate and publish fixtures, then finalize one result, so the stage
        // genuinely `hasRecordedResults` for the next preview.
        const seedingUrl = `${seriesBase}/${stageNumber}/seeding`;
        const seedingPreview = await request({
          method: 'GET',
          url: seedingUrl,
          token: 'organizer',
        });
        await request({
          method: 'POST',
          url: seedingUrl,
          token: 'organizer',
          payload: { seeds: seedingPreview.json().seeds },
        });
        const fixtureRow = await scratch.db
          .selectFrom('fixtures')
          .select('fixture_id')
          .where('stage_id', '=', stageId)
          .executeTakeFirstOrThrow();
        const matchRow = await scratch.db
          .selectFrom('matches')
          .select('match_id')
          .where('fixture_id', '=', fixtureRow.fixture_id)
          .executeTakeFirstOrThrow();

        const competition = new CompetitionRepository(scratch.db);
        await withTransaction(scratch.db, (uow) =>
          competition.recordResult(uow, {
            matchId: matchRow.match_id,
            result: {
              sides: [
                { entrantId: homeEntrantId, statistics: { points: 3 } },
                { entrantId: awayEntrantId, statistics: { points: 0 } },
              ],
              winnerEntrantId: homeEntrantId,
              recordedAt: new Date().toISOString(),
            },
            organizationId,
            ...AUDIT,
          }),
        );

        const shorten = await request({
          method: 'POST',
          url: previewUrl,
          token: 'organizer',
          payload: { span: 3, resolutionClass: 'best-of' },
        });
        expect(shorten.statusCode).toBe(200);
        const shortenFields = shorten.json().fields as {
          field: string;
          blocked?: boolean;
          reason?: string;
        }[];
        const shortenSpan = shortenFields.find((f) => f.field === 'series.span');
        expect(shortenSpan?.blocked).toBe(true);
        expect(shortenSpan?.reason).toContain('audited correction workflow');

        // A classification consulted and found blocking, but returned as a
        // 200 decision rather than thrown, is still recorded — the one
        // refusal shape the central exception filter cannot see.
        const refusal = await scratch.db
          .selectFrom('audit_log')
          .selectAll()
          .where('entity_type', '=', 'stage-series')
          .where('entity_id', '=', stageId)
          .where('action', '=', 'mutation.refused')
          .executeTakeFirst();
        expect(refusal).toBeDefined();
        expect(refusal?.reason).toContain('audited correction workflow');
        expect(refusal?.resulting_state).toBeNull();
      },
    );

    it('previews a seeded stage removal without writes and deletes only after exact-name confirmation', async () => {
      const created = await request({
        method: 'POST',
        url: base,
        token: 'organizer',
        payload: { name: 'Fase para eliminar' },
      });
      expect(created.statusCode).toBe(201);
      const { stageId, number } = created.json();
      const stageUrl = `${base}/${number}`;
      const seedingUrl = `${stageUrl}/seeding`;
      const seedPreview = await request({ method: 'GET', url: seedingUrl, token: 'organizer' });
      expect(seedPreview.statusCode).toBe(200);
      const seeded = await request({
        method: 'POST',
        url: seedingUrl,
        token: 'organizer',
        payload: { seeds: seedPreview.json().seeds },
      });
      expect(seeded.statusCode).toBe(200);

      const fixturesBefore = await scratch.db
        .selectFrom('fixtures')
        .select('fixture_id')
        .where('stage_id', '=', stageId)
        .execute();
      const matchesBefore = await scratch.db
        .selectFrom('matches')
        .innerJoin('fixtures', 'fixtures.fixture_id', 'matches.fixture_id')
        .select('matches.match_id')
        .where('fixtures.stage_id', '=', stageId)
        .execute();
      expect(fixturesBefore.length).toBeGreaterThan(0);
      expect(matchesBefore.length).toBeGreaterThan(0);

      const preview = await request({
        method: 'DELETE',
        url: `${stageUrl}?dryRun=true`,
        token: 'organizer',
        payload: {},
      });
      expect(preview.statusCode).toBe(200);
      expect(preview.json()).toMatchObject({
        stageId,
        stageName: 'Fase para eliminar',
        dryRun: true,
        success: false,
        fixtures: fixturesBefore.length,
        matches: matchesBefore.length,
      });
      await expect(
        scratch.db
          .selectFrom('stages')
          .select('stage_id')
          .where('stage_id', '=', stageId)
          .execute(),
      ).resolves.toHaveLength(1);
      await expect(
        scratch.db
          .selectFrom('fixtures')
          .select('fixture_id')
          .where('stage_id', '=', stageId)
          .execute(),
      ).resolves.toHaveLength(fixturesBefore.length);

      const wrongConfirmation = await request({
        method: 'DELETE',
        url: stageUrl,
        token: 'organizer',
        payload: { confirmationName: 'Otra fase' },
      });
      expect(wrongConfirmation.statusCode).toBe(409);

      const deleted = await request({
        method: 'DELETE',
        url: stageUrl,
        token: 'organizer',
        payload: { confirmationName: 'Fase para eliminar' },
      });
      expect(deleted.statusCode).toBe(200);
      expect(deleted.json()).toMatchObject({
        stageId,
        stageName: 'Fase para eliminar',
        dryRun: false,
        success: true,
        fixtures: fixturesBefore.length,
        matches: matchesBefore.length,
      });
      await expect(
        scratch.db
          .selectFrom('stages')
          .select('stage_id')
          .where('stage_id', '=', stageId)
          .execute(),
      ).resolves.toHaveLength(0);
      await expect(
        scratch.db
          .selectFrom('fixtures')
          .select('fixture_id')
          .where('stage_id', '=', stageId)
          .execute(),
      ).resolves.toHaveLength(0);
      await expect(
        scratch.db
          .selectFrom('matches')
          .innerJoin('fixtures', 'fixtures.fixture_id', 'matches.fixture_id')
          .select('matches.match_id')
          .where('fixtures.stage_id', '=', stageId)
          .execute(),
      ).resolves.toHaveLength(0);
      const audit = await scratch.db
        .selectFrom('audit_log')
        .select(['action', 'actor', 'resulting_state'])
        .where('entity_type', '=', 'stage')
        .where('entity_id', '=', stageId)
        .where('action', '=', 'stage.deleted')
        .executeTakeFirstOrThrow();
      expect(audit).toMatchObject({
        actor: 'user:organizer-1',
        resulting_state: { consequences: { fixtures: fixturesBefore.length } },
      });
      await expect(
        scratch.db
          .selectFrom('outbox_events')
          .select('event_type')
          .where('entity_id', '=', stageId)
          .where('event_type', '=', 'stage.deleted')
          .execute(),
      ).resolves.toHaveLength(1);
    });
  });

  describe('stage allocation', () => {
    const allocationTournamentAlias = 'apertura-0235-allocation';
    const allocationBase = `/api/organizations/${organizationAlias}/tournaments/${allocationTournamentAlias}/stages`;
    let allocationTournamentId = '';
    let higherRatedEntrantId = '';
    let lowerRatedEntrantId = '';

    beforeAll(async () => {
      const discipline = descriptor();
      const enrollment = new EnrollmentRepository(scratch.db);

      await withTransaction(scratch.db, async (uow) => {
        const tournament = await new TournamentRepository(scratch.db).create(uow, {
          organizationId,
          alias: allocationTournamentAlias,
          name: 'Apertura con allocation',
          descriptor: discipline,
          ...AUDIT,
        });
        allocationTournamentId = tournament.tournamentId;
        await new TournamentRepository(scratch.db).createRuleset(uow, {
          tournamentId: tournament.tournamentId,
          organizationId,
          descriptor: discipline,
          overrides: { format: 'round-robin' },
          ...AUDIT,
        });

        // Registered in an order that differs from rating order, so a weighted
        // pre-fill visibly reorders the stage's seeds, and a manual/undeclared
        // one visibly does not.
        const lowly = await enrollment.createTeam(uow, { organizationId, name: 'Lowly', ...AUDIT });
        const lowlyEntrant = await enrollment.registerEntrant(uow, {
          tournamentId: tournament.tournamentId,
          entrantRef: { kind: 'team', teamId: lowly.teamId },
          organizationId,
          ...AUDIT,
        });
        lowerRatedEntrantId = lowlyEntrant.entrantId;

        const mighty = await enrollment.createTeam(uow, {
          organizationId,
          name: 'Mighty',
          ...AUDIT,
        });
        const mightyEntrant = await enrollment.registerEntrant(uow, {
          tournamentId: tournament.tournamentId,
          entrantRef: { kind: 'team', teamId: mighty.teamId },
          organizationId,
          ...AUDIT,
        });
        higherRatedEntrantId = mightyEntrant.entrantId;

        await enrollment.setEntrantAttributes(uow, {
          entrantId: lowerRatedEntrantId,
          attributes: [{ key: 'rating', value: 10, kind: 'numeric' }],
          organizationId,
          ...AUDIT,
        });
        await enrollment.setEntrantAttributes(uow, {
          entrantId: higherRatedEntrantId,
          attributes: [{ key: 'rating', value: 90, kind: 'numeric' }],
          organizationId,
          ...AUDIT,
        });
      });

      for (const entrantId of [lowerRatedEntrantId, higherRatedEntrantId]) {
        await withTransaction(scratch.db, (uow) =>
          enrollment.setEntrantStatus(uow, {
            entrantId,
            status: 'accepted',
            organizationId,
            ...AUDIT,
          }),
        );
      }
    });

    it('persists each declared allocation mode and echoes it back', async () => {
      const automatic = await request({
        method: 'POST',
        url: allocationBase,
        token: 'organizer',
        payload: { allocation: { mode: 'automatic' } },
      });
      expect(automatic.statusCode).toBe(201);
      expect(automatic.json().allocation).toEqual({ mode: 'automatic' });

      const manual = await request({
        method: 'POST',
        url: allocationBase,
        token: 'organizer',
        payload: { allocation: { mode: 'manual' } },
      });
      expect(manual.statusCode).toBe(201);
      expect(manual.json().allocation).toEqual({ mode: 'manual' });

      const weighted = await request({
        method: 'POST',
        url: allocationBase,
        token: 'organizer',
        payload: {
          allocation: { mode: 'weighted', attributeKey: 'rating', direction: 'higher-first' },
        },
      });
      expect(weighted.statusCode).toBe(201);
      expect(weighted.json().allocation).toEqual({
        mode: 'weighted',
        attributeKey: 'rating',
        direction: 'higher-first',
      });
    });

    it('refuses a weighted allocation with no attribute key, storing nothing', async () => {
      const before = await new CompetitionRepository(scratch.db).listStagesOfTournament(
        allocationTournamentId,
      );
      const response = await request({
        method: 'POST',
        url: allocationBase,
        token: 'organizer',
        payload: { allocation: { mode: 'weighted', direction: 'higher-first' } },
      });
      expect(response.statusCode).toBe(400);
      const after = await new CompetitionRepository(scratch.db).listStagesOfTournament(
        allocationTournamentId,
      );
      expect(after).toHaveLength(before.length);
    });

    it("pre-fills a weighted stage's seeding from the declared attribute, higher first", async () => {
      const created = await request({
        method: 'POST',
        url: allocationBase,
        token: 'organizer',
        payload: {
          allocation: { mode: 'weighted', attributeKey: 'rating', direction: 'higher-first' },
        },
      });
      const { number } = created.json();

      const seeding = await request({
        method: 'GET',
        url: `${allocationBase}/${number}/seeding`,
        token: 'organizer',
      });
      expect(seeding.statusCode).toBe(200);
      expect(seeding.json().seeds).toEqual([
        { seed: 1, entrantId: higherRatedEntrantId },
        { seed: 2, entrantId: lowerRatedEntrantId },
      ]);
    });

    it("leaves a manual stage's seeding in registration order, unresolved", async () => {
      const created = await request({
        method: 'POST',
        url: allocationBase,
        token: 'organizer',
        payload: { allocation: { mode: 'manual' } },
      });
      const { number } = created.json();

      const seeding = await request({
        method: 'GET',
        url: `${allocationBase}/${number}/seeding`,
        token: 'organizer',
      });
      expect(seeding.statusCode).toBe(200);
      expect(seeding.json().seeds).toEqual([
        { seed: 1, entrantId: lowerRatedEntrantId },
        { seed: 2, entrantId: higherRatedEntrantId },
      ]);
    });

    it("lists this tournament's numeric entrant-attribute keys, sorted, isolated from other tournaments", async () => {
      const response = await request({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${allocationTournamentAlias}/entrant-attribute-keys`,
        token: 'organizer',
      });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ keys: ['rating'] });

      // tournamentId (the base describe block's own tournament) shares no
      // entrant attributes with this one.
      const isolated = await request({
        method: 'GET',
        url: `/api/organizations/${organizationAlias}/tournaments/${tournamentAlias}/entrant-attribute-keys`,
        token: 'organizer',
      });
      expect(isolated.statusCode).toBe(200);
      expect(isolated.json()).toEqual({ keys: [] });
    });
  });

  describe('Swiss dynamic round progression (POST .../rounds/next)', () => {
    it('refuses next round if stage format is not swiss', async () => {
      // Stage 1 is round-robin
      const res = await request({
        method: 'POST',
        url: `${base}/1/rounds/next`,
        token: 'organizer',
      });
      expect(res.statusCode).toBe(409);
      expect(res.json().errorCode).toBe('stage-not-swiss');
    });

    it('generates next round fixtures once current round matches are completed', async () => {
      // Register a 4th team so we have 4 accepted entrants
      const enrollment = new EnrollmentRepository(scratch.db);
      const team4 = await withTransaction(scratch.db, (uow) =>
        enrollment.createTeam(uow, { organizationId, name: 'Belgrano', ...AUDIT }),
      );
      const entrant4 = await withTransaction(scratch.db, (uow) =>
        enrollment.registerEntrant(uow, {
          tournamentId,
          entrantRef: { kind: 'team', teamId: team4.teamId },
          organizationId,
          ...AUDIT,
        }),
      );
      await withTransaction(scratch.db, (uow) =>
        enrollment.setEntrantStatus(uow, {
          entrantId: entrant4.entrantId,
          status: 'accepted',
          organizationId,
          ...AUDIT,
        }),
      );
      acceptedEntrantIds.push(entrant4.entrantId);

      // 1. Create a 4-entrant Swiss stage
      const created = await request({
        method: 'POST',
        url: base,
        token: 'organizer',
        payload: { name: 'Fase Suiza', format: 'swiss' },
      });
      expect(created.statusCode).toBe(201);
      const { stageId, number: stageNumber } = created.json();
      const seedingUrl = `${base}/${stageNumber}/seeding`;

      // 2. Initial generation via seeding
      const preview = await request({ method: 'GET', url: seedingUrl, token: 'organizer' });
      expect(preview.statusCode).toBe(200);
      const publish = await request({
        method: 'POST',
        url: seedingUrl,
        token: 'organizer',
        payload: { seeds: preview.json().seeds },
      });
      expect(publish.statusCode).toBe(200);

      // 3. Trying to advance before completing round 1 returns 409
      const nextBeforeComplete = await request({
        method: 'POST',
        url: `${base}/${stageNumber}/rounds/next`,
        token: 'organizer',
      });
      expect(nextBeforeComplete.statusCode).toBe(409);
      expect(nextBeforeComplete.json().errorCode).toBe('stage-round-incomplete');

      // 4. Finalize round 1 matches
      const competition = new CompetitionRepository(scratch.db);
      const fixtures = await competition.listFixturesOfStage(stageId);
      expect(fixtures).toHaveLength(2); // 4 entrants / 2 = 2 matches in R1

      const matches = await competition.listMatchesForStage(stageId);
      for (const m of matches) {
        const fixture = fixtures.find((f) => f.fixtureId === m.fixtureId);
        const homeId = fixture?.homeEntrantId;
        const awayId = fixture?.awayEntrantId;
        if (!homeId || !awayId) continue;
        await withTransaction(scratch.db, (uow) =>
          competition.recordResult(uow, {
            matchId: m.matchId,
            result: {
              sides: [
                { entrantId: homeId, statistics: { points: 1 } },
                { entrantId: awayId, statistics: { points: 0 } },
              ],
              winnerEntrantId: homeId,
              recordedAt: new Date().toISOString(),
            },
            organizationId,
            ...AUDIT,
          }),
        );
      }

      // 5. Advance to round 2
      const nextRes = await request({
        method: 'POST',
        url: `${base}/${stageNumber}/rounds/next`,
        token: 'organizer',
      });
      expect(nextRes.statusCode).toBe(200);
      const body = nextRes.json();
      expect(body.stageId).toBe(stageId);

      // 6. Verify round 2 fixtures exist
      const allFixtures = body.fixtures;
      const r2Fixtures = allFixtures.filter((f: { round: number }) => f.round === 2);
      expect(r2Fixtures).toHaveLength(2);
    });
  });

  describe('Legacy single-elimination dynamic round progression (POST .../rounds/next)', () => {
    it('progresses legacy single-elimination from round 1 to round 2 through API and reports real champion', async () => {
      // 1. Create a 4-entrant single-elimination stage
      const created = await request({
        method: 'POST',
        url: base,
        token: 'organizer',
        payload: { name: 'Playoffs', format: 'single-elimination' },
      });
      expect(created.statusCode).toBe(201);
      const { stageId, number: stageNumber } = created.json();
      const seedingUrl = `${base}/${stageNumber}/seeding`;

      // 2. Initial seeding
      const preview = await request({ method: 'GET', url: seedingUrl, token: 'organizer' });
      expect(preview.statusCode).toBe(200);
      // Preserve the legacy write path: new seeding publishes the complete persisted graph.
      const seedIds = preview.json().seeds.map((seed: { entrantId: string }) => seed.entrantId);
      await withTransaction(scratch.db, (uow) =>
        new CompetitionRepository(scratch.db).createFixtures(uow, {
          stageId,
          organizationId,
          ...AUDIT,
          fixtures: [0, 2].map((index) => ({
            round: 1,
            homeEntrantId: seedIds[index],
            awayEntrantId: seedIds[index + 1],
          })),
        }),
      );

      // 3. Trying to advance before completing round 1 returns 409
      const nextBeforeComplete = await request({
        method: 'POST',
        url: `${base}/${stageNumber}/rounds/next`,
        token: 'organizer',
      });
      expect(nextBeforeComplete.statusCode).toBe(409);
      expect(nextBeforeComplete.json().errorCode).toBe('stage-round-incomplete');

      // 4. Complete round 1 matches
      const competition = new CompetitionRepository(scratch.db);
      const fixtures = await competition.listFixturesOfStage(stageId);
      expect(fixtures).toHaveLength(2); // 4 entrants -> 2 matches in R1

      const matches = await competition.listMatchesForStage(stageId);
      for (const m of matches) {
        const fixture = fixtures.find((f) => f.fixtureId === m.fixtureId);
        const homeId = fixture?.homeEntrantId;
        const awayId = fixture?.awayEntrantId;
        if (!homeId || !awayId) continue;
        await withTransaction(scratch.db, (uow) =>
          competition.recordResult(uow, {
            matchId: m.matchId,
            result: {
              sides: [
                { entrantId: homeId, statistics: { points: 85 } },
                { entrantId: awayId, statistics: { points: 65 } },
              ],
              winnerEntrantId: homeId,
              recordedAt: new Date().toISOString(),
            },
            organizationId,
            ...AUDIT,
          }),
        );
      }

      // 5. Advance to round 2 (Final)
      const nextRes = await request({
        method: 'POST',
        url: `${base}/${stageNumber}/rounds/next`,
        token: 'organizer',
      });
      expect(nextRes.statusCode).toBe(200);
      const body = nextRes.json();
      expect(body.stageId).toBe(stageId);

      // 6. Verify round 2 fixtures exist and have real entrants (the R1 winners)
      const allFixtures = body.fixtures;
      const r2Fixtures = allFixtures.filter((f: { round: number }) => f.round === 2);
      expect(r2Fixtures).toHaveLength(1);
      const r2Fixture = r2Fixtures[0];
      if (!r2Fixture) throw new Error('Round 2 fixture missing');
      expect(r2Fixture.homeEntrantId).toBe(fixtures[0]?.homeEntrantId);
      expect(r2Fixture.awayEntrantId).toBe(fixtures[1]?.homeEntrantId);

      // 7. Complete the final match
      const allMatches = await competition.listMatchesForStage(stageId);
      const finalMatch = allMatches.find((m) => m.fixtureId === r2Fixture.fixtureId);
      expect(finalMatch).toBeDefined();
      if (!finalMatch) throw new Error('Final match missing');

      await withTransaction(scratch.db, (uow) =>
        competition.recordResult(uow, {
          matchId: finalMatch.matchId,
          result: {
            sides: [
              { entrantId: r2Fixture.homeEntrantId, statistics: { points: 92 } },
              { entrantId: r2Fixture.awayEntrantId, statistics: { points: 88 } },
            ],
            winnerEntrantId: r2Fixture.homeEntrantId,
            recordedAt: new Date().toISOString(),
          },
          organizationId,
          ...AUDIT,
        }),
      );

      // 8. Attempting to advance again reports stage-already-completed
      const nextAfterFinal = await request({
        method: 'POST',
        url: `${base}/${stageNumber}/rounds/next`,
        token: 'organizer',
      });
      expect(nextAfterFinal.statusCode).toBe(409);
      expect(nextAfterFinal.json().errorCode).toBe('stage-already-completed');

      // 9. Verify bracket view has real scores and no placeholder or NaN
      const bracketPreview = await request({
        method: 'GET',
        url: seedingUrl,
        token: 'organizer',
      });
      expect(bracketPreview.statusCode).toBe(200);
      const bracketMatches = bracketPreview.json().zones[0].matches;
      const finalNode = bracketMatches.find((b: { round: number }) => b.round === 2);
      expect(finalNode).toBeDefined();
      expect(finalNode.slots[0].kind).toBe('entrant');
      expect(finalNode.slots[0].entrantId).toBe(r2Fixture.homeEntrantId);
      expect(finalNode.slots[0].score).toBe(92);
      expect(finalNode.slots[1].kind).toBe('entrant');
      expect(finalNode.slots[1].entrantId).toBe(r2Fixture.awayEntrantId);
      expect(finalNode.slots[1].score).toBe(88);
    });
  });
});
