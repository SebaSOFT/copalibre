import { Module, type INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { footballDescriptor, type DisciplineDescriptor } from '@copalibre/domain';
import {
  CompetitionRepository,
  EnrollmentRepository,
  MatchAssignmentRepository,
  OrganizationRepository,
  PersonRepository,
  ProjectionStore,
  StatisticProjection,
  StatisticRepository,
  TagRepository,
  TournamentRepository,
  newId,
  withTransaction,
  type Refold,
} from '@copalibre/persistence';
import { createRefold } from '@copalibre/statistics-refold';
import { createMigratedDatabase } from '../../../../packages/persistence/src/test-support/scratch-database.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { OrganizationAccessGuard } from '../auth/organization-access.guard.js';
import type { AuthenticatedSubject } from '../auth/request-context.js';
import { TokenVerifier } from '../auth/token-verifier.js';
import { DATABASE } from '../database.token.js';
import { MatchControlController } from './match-control.controller.js';
import { applyApiPathPrefix } from '../http/api-path-prefix.js';

const AUDIT = { actor: 'user:seed', authorizationContext: 'seed' } as const;

/**
 * Shared HTTP stack for event-recording side effects and finalization through
 * `MatchControlController`: live vs on-finalize statistics, payload-field target
 * attribution, declared tag facts, and per-side `resultReason` at finalize.
 */
describe('match-control event effects & result reason (integration)', () => {
  let app: INestApplication;
  let scratch: Awaited<ReturnType<typeof createMigratedDatabase>>;
  let organizationId = '';
  const orgAlias = 'liga-effects';

  function inject(
    method: 'GET' | 'POST',
    url: string,
    token?: string,
    payload?: unknown,
    idempotencyKey?: string,
  ) {
    return (app as NestFastifyApplication).inject({
      method,
      url,
      headers: token
        ? {
            authorization: `Bearer ${token}`,
            ...(method === 'POST'
              ? { 'idempotency-key': idempotencyKey ?? crypto.randomUUID() }
              : {}),
          }
        : {},
      payload: payload as never,
    });
  }

  async function seedActiveMatch(options: {
    tournamentAlias: string;
    tournamentName: string;
    descriptor: DisciplineDescriptor;
    teamNames: readonly string[];
    playerNames?: readonly string[];
    capabilities: Parameters<MatchAssignmentRepository['appoint']>[1]['capabilities'];
  }) {
    const tournaments = new TournamentRepository(scratch.db);
    const enrollment = new EnrollmentRepository(scratch.db);
    const persons = new PersonRepository(scratch.db);
    const competition = new CompetitionRepository(scratch.db);

    return withTransaction(scratch.db, async (uow) => {
      await tournaments.saveDescriptor(uow, options.descriptor, { organizationId, ...AUDIT });
      const tournament = await tournaments.create(uow, {
        organizationId,
        alias: options.tournamentAlias,
        name: options.tournamentName,
        descriptor: options.descriptor,
        ...AUDIT,
      });

      const teams = await Promise.all(
        options.teamNames.map((name) =>
          enrollment.createTeam(uow, { organizationId, name, ...AUDIT }),
        ),
      );
      const entrants = await Promise.all(
        teams.map((team) =>
          enrollment.registerEntrant(uow, {
            organizationId,
            tournamentId: tournament.tournamentId,
            entrantRef: { kind: 'team', teamId: team.teamId },
            ...AUDIT,
          }),
        ),
      );

      const registeredPersons: { personId: string; name: string }[] = [];
      for (const name of options.playerNames ?? []) {
        const { person } = await persons.register(uow, {
          organizationId,
          displayName: name,
          ...AUDIT,
        });
        if (teams[0]) {
          await persons.enlist(uow, {
            personId: person.personId,
            teamId: teams[0].teamId,
            role: 'player',
            organizationId,
            ...AUDIT,
          });
        }
        registeredPersons.push({ personId: person.personId, name });
      }

      const stage = await competition.createStageInTournament(uow, {
        tournamentId: tournament.tournamentId,
        number: 1,
        name: 'Regular',
        format: 'round-robin',
        organizationId,
        ...AUDIT,
      });
      const [fixture] = await competition.createFixtures(uow, {
        stageId: stage.stageId,
        fixtures: [
          {
            round: 1,
            homeEntrantId: entrants[0]?.entrantId,
            ...(entrants[1] ? { awayEntrantId: entrants[1].entrantId } : {}),
          },
        ],
        organizationId,
        ...AUDIT,
      });
      const match = await competition.createMatch(uow, {
        fixtureId: fixture?.fixtureId ?? '',
        number: 1,
        organizationId,
        ...AUDIT,
      });
      const segment = await competition.createSegment(uow, {
        matchId: match.matchId,
        type: 'half',
        number: 1,
        organizationId,
        ...AUDIT,
      });
      await competition.setSegmentState(uow, {
        segmentId: segment.segmentId,
        state: 'active',
        organizationId,
        ...AUDIT,
      });
      await competition.applyCommand(uow, {
        matchId: match.matchId,
        command: 'start',
        status: 'in-progress',
        grantedBy: 'seed',
        organizationId,
        ...AUDIT,
      });

      if (registeredPersons.length > 0 && entrants[0]) {
        await uow.tx
          .insertInto('match_rosters')
          .values([
            {
              match_id: match.matchId,
              entrant_id: entrants[0].entrantId,
              roster_members: JSON.stringify(
                registeredPersons.map((p) => ({
                  personId: p.personId,
                  name: p.name,
                  onField: true,
                })),
              ),
              updated_at: new Date(),
            },
            ...(entrants[1]
              ? [
                  {
                    match_id: match.matchId,
                    entrant_id: entrants[1].entrantId,
                    roster_members: JSON.stringify([]),
                    updated_at: new Date(),
                  },
                ]
              : []),
          ])
          .execute();
      }

      await new MatchAssignmentRepository(scratch.db).appoint(uow, {
        organizationId,
        subjectId: 'referee',
        scope: { kind: 'match', matchId: match.matchId },
        capabilities: options.capabilities,
        ...AUDIT,
      });

      return {
        matchId: match.matchId,
        segmentId: segment.segmentId,
        entrantIds: entrants.map((e) => e.entrantId),
        personIds: registeredPersons.map((p) => p.personId),
      };
    });
  }

  beforeAll(async () => {
    scratch = await createMigratedDatabase('match-control-effects');
    @Module({
      controllers: [MatchControlController],
      providers: [
        { provide: DATABASE, useValue: scratch.db },
        {
          provide: TokenVerifier,
          useValue: {
            verify: async (token: string): Promise<AuthenticatedSubject> => {
              if (token !== 'referee') throw new Error('unknown token');
              return { subjectId: 'referee', scopes: ['copalibre.control'], organizationId };
            },
          },
        },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: OrganizationAccessGuard },
        Reflector,
      ],
    })
    class IntegrationModule {}
    const module = await Test.createTestingModule({ imports: [IntegrationModule] }).compile();
    app = module.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    applyApiPathPrefix(app);
    await app.init();
    await (app as NestFastifyApplication).getHttpAdapter().getInstance().ready();

    const organization = await withTransaction(scratch.db, (uow) =>
      new OrganizationRepository(scratch.db).create(uow, {
        alias: orgAlias,
        name: 'Liga Effects',
        ...AUDIT,
      }),
    );
    organizationId = organization.organizationId;

    const principalId = newId();
    await scratch.db
      .insertInto('identity_principals')
      .values({
        principal_id: principalId,
        email: 'referee@effects-test',
        oidc_subject_id: 'referee',
        name: null,
        picture: null,
        created_at: new Date(),
        updated_at: new Date(),
      })
      .execute();
    await scratch.db
      .insertInto('organization_role_assignments')
      .values({
        assignment_id: newId(),
        organization_id: organizationId,
        principal_id: principalId,
        email: 'referee@effects-test',
        role: 'referee',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
        deleted_at: null,
      })
      .execute();
  });

  afterAll(async () => {
    await app?.close();
    await scratch?.drop();
  });

  describe('live-cadence statistics inside the event-recording transaction', () => {
    let matchId = '';
    let segmentId = '';
    let personId = '';
    let entrantId = '';

    beforeAll(async () => {
      const descriptorId = newId();
      const descriptor = footballDescriptor({
        descriptorId,
        alias: `football-${descriptorId}`,
        collectors: [
          {
            code: 'goals-live',
            label: 'Goals (live)',
            source: { kind: 'event', definitionCodes: ['goal'] },
            measure: { kind: 'count' },
            granularity: { actor: 'person', competition: 'match' },
            cadence: { kind: 'live' },
          },
          {
            code: 'goals-final',
            label: 'Goals (on finalize)',
            source: { kind: 'event', definitionCodes: ['goal'] },
            measure: { kind: 'count' },
            granularity: { actor: 'person', competition: 'match' },
          },
        ],
      });
      const seeded = await seedActiveMatch({
        tournamentAlias: 'apertura-live',
        tournamentName: 'Apertura Live',
        descriptor,
        teamNames: ['Norte-Live'],
        playerNames: ['Jugador Live'],
        capabilities: ['match.record-event'],
      });
      matchId = seeded.matchId;
      segmentId = seeded.segmentId;
      entrantId = seeded.entrantIds[0] ?? '';
      personId = seeded.personIds[0] ?? '';
    });

    it("updates a live collector's total as events are recorded, and a default collector's only at finalize", async () => {
      const response = await inject(
        'POST',
        `/api/organizations/${orgAlias}/tournaments/apertura-live/matches/${matchId}/events`,
        'referee',
        {
          definitionCode: 'goal',
          segmentId,
          occurredAt: Date.now(),
          side: entrantId,
          personId,
        },
        '01890000-0000-7000-8000-0000000000a1',
      );
      expect(response.statusCode).toBe(201);

      const statistics = new StatisticRepository(scratch.db);
      const liveTotalsBeforeFinalize = await statistics.readTotals(
        {
          organizationId,
          collectorCode: 'goals-live',
          actorGranularity: 'person',
          competitionGranularity: 'match',
          competitionId: matchId,
        },
        { kind: 'count' },
      );
      const finalTotalsBeforeFinalize = await statistics.readTotals(
        {
          organizationId,
          collectorCode: 'goals-final',
          actorGranularity: 'person',
          competitionGranularity: 'match',
          competitionId: matchId,
        },
        { kind: 'count' },
      );

      expect(liveTotalsBeforeFinalize).toEqual([
        { actorId: personId, competitionId: matchId, value: 1, samples: 1 },
      ]);
      expect(finalTotalsBeforeFinalize).toEqual([]);

      // Finalize: the on-finalize collector's total appears only now, via the
      // same `refold` the worker would drive off `match.finalized`.
      await withTransaction(scratch.db, (uow) =>
        new CompetitionRepository(scratch.db).recordResult(uow, {
          matchId,
          result: {
            sides: [{ entrantId, statistics: { 'goals-for': 1 } }],
            recordedAt: new Date().toISOString(),
          },
          organizationId,
          ...AUDIT,
        }),
      );
      const refold: Refold = createRefold(scratch.db);
      await withTransaction(scratch.db, async (uow) => {
        const version = await new ProjectionStore(scratch.db).nextVersion(uow, {
          projectionType: 'statistic-totals',
          entityId: matchId,
        });
        return new StatisticProjection(statistics, refold).apply(uow, {
          eventType: 'match.finalized',
          organizationId,
          entityId: matchId,
          projectionVersion: version,
        });
      });

      const finalTotalsAfterFinalize = await statistics.readTotals(
        {
          organizationId,
          collectorCode: 'goals-final',
          actorGranularity: 'person',
          competitionGranularity: 'match',
          competitionId: matchId,
        },
        { kind: 'count' },
      );
      expect(finalTotalsAfterFinalize).toEqual([
        { actorId: personId, competitionId: matchId, value: 1, samples: 1 },
      ]);
    });
  });

  describe('target attribution inside the event-recording transaction', () => {
    let matchId = '';
    let segmentId = '';
    let entrantNorte = '';
    let personScorer = '';
    let personAssist = '';

    beforeAll(async () => {
      const descriptorId = newId();
      const base = footballDescriptor({ descriptorId, alias: `football-${descriptorId}` });
      const eventDefinitions = base.eventDefinitions.map((definition) =>
        definition.code === 'goal'
          ? {
              ...definition,
              effects: [
                ...(definition.effects ?? []),
                {
                  kind: 'tag' as const,
                  tagCode: 'credited-with-assist',
                  action: 'applied' as const,
                  target: { payloadField: 'assistedBy' },
                },
              ],
            }
          : definition,
      );
      const descriptor = footballDescriptor({
        descriptorId,
        alias: `football-${descriptorId}`,
        eventDefinitions,
        tags: [
          {
            code: 'credited-with-assist',
            label: 'Credited with assist',
            appliesTo: ['person'],
            producedAt: 'match',
          },
        ],
        collectors: [
          {
            code: 'assists-live',
            label: 'Assists (live)',
            source: {
              kind: 'event',
              definitionCodes: ['goal'],
              actorSource: { payloadField: 'assistedBy' },
            },
            measure: { kind: 'count' },
            granularity: { actor: 'person', competition: 'match' },
            cadence: { kind: 'live' },
          },
        ],
      });

      const seeded = await seedActiveMatch({
        tournamentAlias: 'apertura-target',
        tournamentName: 'Apertura Target',
        descriptor,
        teamNames: ['Norte-Target', 'Sur-Target'],
        playerNames: ['Goleador', 'Asistidor'],
        capabilities: ['match.record-event'],
      });
      matchId = seeded.matchId;
      segmentId = seeded.segmentId;
      entrantNorte = seeded.entrantIds[0] ?? '';
      personScorer = seeded.personIds[0] ?? '';
      personAssist = seeded.personIds[1] ?? '';
    });

    it('snapshots segmentElapsedSeconds, tags the payload-named assist provider, and updates their live total — all from one request', async () => {
      const response = await inject(
        'POST',
        `/api/organizations/${orgAlias}/tournaments/apertura-target/matches/${matchId}/events`,
        'referee',
        {
          definitionCode: 'goal',
          segmentId,
          occurredAt: Date.now(),
          side: entrantNorte,
          personId: personScorer,
          payload: { assistedBy: personAssist },
        },
        '01890000-0000-7000-8000-0000000000c1',
      );
      expect(response.statusCode).toBe(201);

      const persisted = await scratch.db
        .selectFrom('match_events')
        .select(['segment_elapsed_seconds', 'person_id'])
        .where('match_id', '=', matchId)
        .executeTakeFirstOrThrow();
      expect(typeof persisted.segment_elapsed_seconds).toBe('number');
      expect(persisted.person_id).toBe(personScorer);

      const facts = await new TagRepository(scratch.db).factsFor({
        organizationId,
        code: 'credited-with-assist',
      });
      expect(facts).toHaveLength(1);
      expect(facts[0]).toMatchObject({
        code: 'credited-with-assist',
        action: 'applied',
        actorGranularity: 'person',
        actorId: personAssist,
        competitionGranularity: 'match',
        competitionId: matchId,
      });

      const statistics = new StatisticRepository(scratch.db);
      const assistsLive = await statistics.readTotals(
        {
          organizationId,
          collectorCode: 'assists-live',
          actorGranularity: 'person',
          competitionGranularity: 'match',
          competitionId: matchId,
        },
        { kind: 'count' },
      );
      expect(assistsLive).toEqual([
        { actorId: personAssist, competitionId: matchId, value: 1, samples: 1 },
      ]);
    });
  });

  describe('tag facts inside the event-recording transaction', () => {
    let matchId = '';
    let segmentId = '';
    let personId = '';
    let entrantId = '';

    beforeAll(async () => {
      const descriptorId = newId();
      const base = footballDescriptor({ descriptorId, alias: `football-${descriptorId}` });
      const eventDefinitions = base.eventDefinitions.map((definition) =>
        definition.code === 'goal'
          ? {
              ...definition,
              effects: [
                ...(definition.effects ?? []),
                { kind: 'tag' as const, tagCode: 'captain', action: 'applied' as const },
              ],
            }
          : definition,
      );
      const descriptor = footballDescriptor({
        descriptorId,
        alias: `football-${descriptorId}`,
        eventDefinitions,
        tags: [{ code: 'captain', label: 'Captain', appliesTo: ['person'], producedAt: 'match' }],
      });
      const seeded = await seedActiveMatch({
        tournamentAlias: 'apertura-tags',
        tournamentName: 'Apertura Tags',
        descriptor,
        teamNames: ['Norte-Tags'],
        playerNames: ['Jugador Tags'],
        capabilities: ['match.record-event'],
      });
      matchId = seeded.matchId;
      segmentId = seeded.segmentId;
      entrantId = seeded.entrantIds[0] ?? '';
      personId = seeded.personIds[0] ?? '';
    });

    it('a recorded event carrying a declared tag effect writes a real tag_facts row', async () => {
      const response = await inject(
        'POST',
        `/api/organizations/${orgAlias}/tournaments/apertura-tags/matches/${matchId}/events`,
        'referee',
        {
          definitionCode: 'goal',
          segmentId,
          occurredAt: Date.now(),
          side: entrantId,
          personId,
        },
        '01890000-0000-7000-8000-0000000000b1',
      );
      expect(response.statusCode).toBe(201);

      const facts = await new TagRepository(scratch.db).factsFor({
        organizationId,
        code: 'captain',
      });
      expect(facts).toHaveLength(1);
      expect(facts[0]).toMatchObject({
        code: 'captain',
        action: 'applied',
        actorGranularity: 'person',
        actorId: personId,
        competitionGranularity: 'match',
        competitionId: matchId,
      });
    });
  });

  describe('result reason per competitor', () => {
    let matchId = '';
    let segmentId = '';
    const entrantIds: string[] = [];
    const base = () => `/api/organizations/${orgAlias}/tournaments/apertura-rr/matches/${matchId}`;

    beforeAll(async () => {
      const descriptorId = newId();
      const descriptor = footballDescriptor({ descriptorId, alias: `football-${descriptorId}` });
      const seeded = await seedActiveMatch({
        tournamentAlias: 'apertura-rr',
        tournamentName: 'Apertura RR',
        descriptor,
        teamNames: ['Norte-RR', 'Sur-RR'],
        capabilities: ['match.finalize', 'match.record-event'],
      });
      matchId = seeded.matchId;
      segmentId = seeded.segmentId;
      entrantIds.push(...seeded.entrantIds);
    });

    it('persists a per-side resultReason at finalize and reads it back from the console projection', async () => {
      const response = await inject('POST', `${base()}/commands/finalize`, 'referee', {
        sides: [
          { entrantId: entrantIds[0], statistics: {} },
          { entrantId: entrantIds[1], statistics: {}, resultReason: 'walkover' },
        ],
        winnerEntrantId: entrantIds[0],
      });
      expect(response.statusCode).toBe(201);

      const projection = await inject('GET', `${base()}/console`, 'referee');
      const result = projection.json().result as {
        readonly sides: readonly { readonly entrantId: string; readonly resultReason?: string }[];
      };
      const winner = result.sides.find((side) => side.entrantId === entrantIds[0]);
      const loser = result.sides.find((side) => side.entrantId === entrantIds[1]);
      // An omitted reason is written explicitly as 'played', never left implicit.
      expect(winner?.resultReason).toBe('played');
      expect(loser?.resultReason).toBe('walkover');
    });

    it('rejects segment references once finalized, matching every other post-finalize refusal', async () => {
      const response = await inject('POST', `${base()}/events`, 'referee', {
        definitionCode: 'goal',
        segmentId,
        occurredAt: Date.now(),
      });
      expect(response.statusCode).toBe(400);
    });
  });
});
