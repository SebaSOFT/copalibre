import { Module, type INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import {
  footballDescriptor,
  type DisciplineDescriptor,
  type EventDefinition,
} from '@copalibre/domain';
import {
  AuditReader,
  CompetitionRepository,
  EnrollmentRepository,
  MatchAssignmentRepository,
  OrganizationRepository,
  OutboxReader,
  TournamentRepository,
  newId,
  withTransaction,
} from '@copalibre/persistence';
import { createMigratedDatabase } from '../../../../packages/persistence/src/test-support/scratch-database.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { OrganizationAccessGuard } from '../auth/organization-access.guard.js';
import type { AuthenticatedSubject } from '../auth/request-context.js';
import { TokenVerifier } from '../auth/token-verifier.js';
import { DATABASE } from '../database.token.js';
import { createApiValidationPipe } from '../http/validation.js';
import { MatchControlController } from './match-control.controller.js';
import { PublicProjectionsController } from './public-projections.controller.js';
import { applyApiPathPrefix } from '../http/api-path-prefix.js';

const audit = { actor: 'user:seed', authorizationContext: 'seed' } as const;
const subjects: Record<string, AuthenticatedSubject> = {
  referee: { subjectId: 'referee', scopes: ['copalibre.control'] },
};

interface CounterValues {
  code: string;
  scope: 'match' | 'segment';
  allowance?: number;
  warnAt?: number;
  values: { entrantId: string; value: number }[];
}

/**
 * End-to-end live-indicator coverage on `MatchControlController` + `PublicProjectionsController`:
 * - Declared match counters (tally per side, live + report views, past-allowance recording).
 * - Declared timed penalties (`sin-bin`, manual resolution, expiry, audit + outbox side effects).
 */
describe('public live indicators: counters & timed penalties (integration)', () => {
  let app: INestApplication;
  let scratch: Awaited<ReturnType<typeof createMigratedDatabase>>;
  let organizationId = '';

  async function request(method: 'GET' | 'POST', url: string, token?: string, payload?: unknown) {
    return (app as NestFastifyApplication).inject({
      method,
      url,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      payload: payload as never,
    });
  }

  async function seedMatchTournament(options: {
    alias: string;
    name: string;
    descriptor: DisciplineDescriptor;
    capabilities: Parameters<MatchAssignmentRepository['appoint']>[1]['capabilities'];
  }) {
    const tournaments = new TournamentRepository(scratch.db);
    const enrollment = new EnrollmentRepository(scratch.db);
    const competition = new CompetitionRepository(scratch.db);

    const createdTournament = await withTransaction(scratch.db, async (uow) => {
      await tournaments.saveDescriptor(uow, options.descriptor, { organizationId, ...audit });
      return tournaments.create(uow, {
        organizationId,
        alias: options.alias,
        name: options.name,
        descriptor: options.descriptor,
        ...audit,
      });
    });
    await withTransaction(scratch.db, (uow) =>
      tournaments.publish(uow, {
        tournamentId: createdTournament.tournamentId,
        organizationId,
        ...audit,
      }),
    );

    return withTransaction(scratch.db, async (uow) => {
      const stage = await competition.createStageInTournament(uow, {
        tournamentId: createdTournament.tournamentId,
        number: 1,
        name: 'Regular',
        format: 'round-robin',
        organizationId,
        ...audit,
      });
      const entrants = await Promise.all(
        ['Norte', 'Sur'].map(async (teamName) => {
          const team = await enrollment.createTeam(uow, {
            organizationId,
            name: `${options.alias}-${teamName}`,
            ...audit,
          });
          return enrollment.registerEntrant(uow, {
            organizationId,
            tournamentId: createdTournament.tournamentId,
            entrantRef: { kind: 'team', teamId: team.teamId },
            ...audit,
          });
        }),
      );
      const entrantIds = entrants.map((entrant) => entrant.entrantId);
      const [fixture] = await competition.createFixtures(uow, {
        stageId: stage.stageId,
        fixtures: [
          {
            round: 1,
            homeEntrantId: entrantIds[0],
            awayEntrantId: entrantIds[1],
          },
        ],
        organizationId,
        ...audit,
      });
      const match = await competition.createMatch(uow, {
        fixtureId: fixture?.fixtureId ?? '',
        number: 1,
        organizationId,
        ...audit,
      });
      const segment = await competition.createSegment(uow, {
        matchId: match.matchId,
        type: 'half',
        number: 1,
        organizationId,
        ...audit,
      });
      await competition.setSegmentState(uow, {
        segmentId: segment.segmentId,
        state: 'active',
        organizationId,
        ...audit,
      });
      await competition.applyCommand(uow, {
        matchId: match.matchId,
        command: 'start',
        status: 'in-progress',
        grantedBy: 'seed',
        organizationId,
        ...audit,
      });
      await new MatchAssignmentRepository(scratch.db).appoint(uow, {
        organizationId,
        subjectId: 'referee',
        scope: { kind: 'match', matchId: match.matchId },
        capabilities: options.capabilities,
        ...audit,
      });
      return {
        stageId: stage.stageId,
        matchId: match.matchId,
        segmentId: segment.segmentId,
        entrantIds,
      };
    });
  }

  beforeAll(async () => {
    scratch = await createMigratedDatabase('public-live-indicators');

    @Module({
      controllers: [MatchControlController, PublicProjectionsController],
      providers: [
        { provide: DATABASE, useValue: scratch.db },
        {
          provide: TokenVerifier,
          useValue: {
            verify: async (token: string): Promise<AuthenticatedSubject> => {
              const subject = subjects[token];
              if (!subject) throw new Error('unknown token');
              return { ...subject, organizationId };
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
    app.useGlobalPipes(createApiValidationPipe());
    await app.init();
    await (app as NestFastifyApplication).getHttpAdapter().getInstance().ready();

    const organization = await withTransaction(scratch.db, (uow) =>
      new OrganizationRepository(scratch.db).create(uow, {
        alias: 'liga-prueba',
        name: 'Liga Prueba',
        ...audit,
      }),
    );
    organizationId = organization.organizationId;

    const principalId = newId();
    await scratch.db
      .insertInto('identity_principals')
      .values({
        principal_id: principalId,
        email: 'referee@test',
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
        email: 'referee@test',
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

  describe('public match counters', () => {
    let matchId = '';
    let segmentId = '';
    let scheduledOrdinal = 0;
    let forfeitedOrdinal = 0;
    const entrantIds: string[] = [];
    const consoleBase = () =>
      `/api/organizations/liga-prueba/tournaments/apertura/matches/${matchId}`;
    const publicLiveUrl = () => `/api/organizations/liga-prueba/tournaments/apertura/live`;
    const publicReportUrl = () =>
      `/api/organizations/liga-prueba/tournaments/apertura/stages/1/matches/1`;

    async function countersOfLive(): Promise<CounterValues[] | undefined> {
      const data = (await request('GET', publicLiveUrl())).json() as {
        matches: { matchId: string; counters?: CounterValues[] }[];
      };
      return data.matches.find((m) => m.matchId === matchId)?.counters;
    }

    function valueOf(counters: CounterValues[] | undefined, code: string, entrantId: string) {
      return counters?.find((c) => c.code === code)?.values.find((v) => v.entrantId === entrantId)
        ?.value;
    }

    beforeAll(async () => {
      const competition = new CompetitionRepository(scratch.db);
      const sideEvent = (code: string): EventDefinition => ({
        code,
        label: code,
        category: 'negative',
        permittedSegmentTypes: ['half'],
        actorRequirement: 'side',
        payloadSchema: { type: 'object' },
        effects: [],
      });
      const descriptorId = newId();
      const descriptor: DisciplineDescriptor = footballDescriptor({
        descriptorId,
        alias: `football-${descriptorId}`,
        eventDefinitions: [
          ...footballDescriptor().eventDefinitions,
          sideEvent('team-foul'),
          sideEvent('timeout'),
        ],
        matchCounters: [
          {
            code: 'team-fouls',
            label: 'Team fouls',
            shortLabel: 'F',
            events: ['team-foul'],
            scope: 'match',
            warnAt: 3,
          },
          {
            code: 'timeouts',
            label: 'Timeouts',
            shortLabel: 'TM',
            events: ['timeout'],
            scope: 'segment',
            allowance: 1,
          },
        ],
      });

      const seeded = await seedMatchTournament({
        alias: 'apertura',
        name: 'Apertura',
        descriptor,
        capabilities: ['match.record-event'],
      });
      matchId = seeded.matchId;
      segmentId = seeded.segmentId;
      entrantIds.push(...seeded.entrantIds);

      // A scheduled match and a match to be forfeited, after the one in play in the bracket order.
      await withTransaction(scratch.db, async (uow) => {
        const fixtures = await competition.createFixtures(uow, {
          stageId: seeded.stageId,
          fixtures: [
            { round: 2, homeEntrantId: entrantIds[0], awayEntrantId: entrantIds[1] },
            { round: 3, homeEntrantId: entrantIds[0], awayEntrantId: entrantIds[1] },
          ],
          organizationId,
          ...audit,
        });
        const scheduled = await competition.createMatch(uow, {
          fixtureId: fixtures[0]?.fixtureId ?? '',
          number: 1,
          organizationId,
          ...audit,
        });
        const forfeited = await competition.createMatch(uow, {
          fixtureId: fixtures[1]?.fixtureId ?? '',
          number: 1,
          organizationId,
          ...audit,
        });
        scheduledOrdinal = 2;
        forfeitedOrdinal = 3;
        await scratch.db
          .updateTable('matches')
          .set({ status: 'forfeited' })
          .where('match_id', '=', forfeited.matchId)
          .execute();
        expect(scheduled.matchId).toBeDefined();
      });
    });

    it('omits the counters field from the report of a scheduled or forfeited match', async () => {
      for (const ordinal of [scheduledOrdinal, forfeitedOrdinal]) {
        const response = await request(
          'GET',
          `/api/organizations/liga-prueba/tournaments/apertura/stages/1/matches/${ordinal}`,
        );
        expect(response.statusCode).toBe(200);
        const body = response.json() as Record<string, unknown>;
        expect(body).not.toHaveProperty('counters');
        // The page of a match not yet in play still follows the stream, for any status.
        expect(body).toMatchObject({ tracksLiveIndicators: true, matchId: expect.any(String) });
      }
    });

    it('shows every declared counter at zero before anything is recorded', async () => {
      const counters = await countersOfLive();
      expect(counters?.map((c) => c.code)).toEqual(['team-fouls', 'timeouts']);
      expect(valueOf(counters, 'team-fouls', entrantIds[0] ?? '')).toBe(0);
      expect(counters?.find((c) => c.code === 'timeouts')).toMatchObject({
        scope: 'segment',
        allowance: 1,
      });
      expect(counters?.find((c) => c.code === 'team-fouls')).toMatchObject({ warnAt: 3 });
    });

    it('counts recorded team fouls per side on the live projection and the match report', async () => {
      for (let index = 0; index < 4; index += 1) {
        const recorded = await request('POST', `${consoleBase()}/events`, 'referee', {
          definitionCode: 'team-foul',
          segmentId,
          occurredAt: Date.now(),
          side: entrantIds[0],
        });
        expect(recorded.statusCode).toBe(201);
      }

      const counters = await countersOfLive();
      expect(valueOf(counters, 'team-fouls', entrantIds[0] ?? '')).toBe(4);
      expect(valueOf(counters, 'team-fouls', entrantIds[1] ?? '')).toBe(0);

      const report = (await request('GET', publicReportUrl())).json() as {
        counters?: CounterValues[];
      };
      expect(valueOf(report.counters, 'team-fouls', entrantIds[0] ?? '')).toBe(4);
    });

    it('derives the counts from the recorded events on every request, with no stored total', async () => {
      const before = await countersOfLive();
      expect(valueOf(before, 'team-fouls', entrantIds[0] ?? '')).toBe(4);

      // A row written straight into the event log, bypassing the console route: no total is kept
      // anywhere else, so the next projection must count it.
      await scratch.db
        .insertInto('match_events')
        .values({
          event_id: newId(),
          match_id: matchId,
          segment_id: segmentId,
          definition_code: 'team-foul',
          occurred_at: new Date(),
          sequence: 900,
          side: entrantIds[0] ?? null,
          person_id: null,
          payload: JSON.stringify({}),
          notes: null,
          segment_elapsed_seconds: null,
          created_at: new Date(),
        })
        .execute();

      expect(valueOf(await countersOfLive(), 'team-fouls', entrantIds[0] ?? '')).toBe(5);
      const report = (await request('GET', publicReportUrl())).json() as {
        counters?: CounterValues[];
      };
      expect(valueOf(report.counters, 'team-fouls', entrantIds[0] ?? '')).toBe(5);
    });

    it('accepts a timeout past its allowance and reports it as 2 against an allowance of 1', async () => {
      for (let index = 0; index < 2; index += 1) {
        const recorded = await request('POST', `${consoleBase()}/events`, 'referee', {
          definitionCode: 'timeout',
          segmentId,
          occurredAt: Date.now(),
          side: entrantIds[1],
        });
        expect(recorded.statusCode).toBe(201);
      }

      const counters = await countersOfLive();
      expect(valueOf(counters, 'timeouts', entrantIds[1] ?? '')).toBe(2);
      expect(counters?.find((c) => c.code === 'timeouts')?.allowance).toBe(1);
    });
  });

  describe('public live projection timed penalties', () => {
    let matchId = '';
    let segmentId = '';
    const entrantIds: string[] = [];
    const consoleBase = () =>
      `/api/organizations/liga-prueba/tournaments/apertura-penalties/matches/${matchId}`;
    const publicLiveUrl = () =>
      `/api/organizations/liga-prueba/tournaments/apertura-penalties/live`;

    beforeAll(async () => {
      const descriptorId = newId();
      // "sin-bin" names the timed-penalty shape generically, matching the
      // descriptor schema's own live-match fixture — the discipline that owns
      // this rule is never named in a discipline-agnostic capability's tests.
      const descriptor = footballDescriptor({
        descriptorId,
        alias: `football-${descriptorId}`,
        eventDefinitions: [
          ...footballDescriptor().eventDefinitions,
          {
            code: 'sin-bin',
            label: 'Sin bin',
            category: 'negative',
            permittedSegmentTypes: ['half'],
            actorRequirement: 'side',
            payloadSchema: { type: 'object' },
            effects: [
              {
                kind: 'timed-penalty',
                durationSeconds: 180,
                affects: 'side',
                allowManualResolution: true,
              },
            ],
          },
        ],
      });

      const seeded = await seedMatchTournament({
        alias: 'apertura-penalties',
        name: 'Apertura Penalties',
        descriptor,
        capabilities: ['match.record-event', 'match.resolve-timer'],
      });
      matchId = seeded.matchId;
      segmentId = seeded.segmentId;
      entrantIds.push(...seeded.entrantIds);
    });

    it('omits the penalty indicator and possession field before anything is recorded', async () => {
      const response = await request('GET', publicLiveUrl());
      expect(response.statusCode).toBe(200);
      const data = response.json() as { matches: { matchId: string }[] };
      const match = data.matches.find((m) => m.matchId === matchId);
      expect(match).toBeDefined();
      expect(match).not.toHaveProperty('activePenalties');
      expect(match).not.toHaveProperty('possessionEntrantId');
      // The football descriptor declares no match counters, so the field is absent.
      expect(match).not.toHaveProperty('counters');
    });

    it('reflects an authorized timed penalty on the public live projection, with audit and outbox side effects', async () => {
      const outboxBefore = (await new OutboxReader(scratch.db).pending()).filter(
        (event) => event.entityId === matchId && event.eventType === 'match.console-projection',
      ).length;

      const recorded = await request('POST', `${consoleBase()}/events`, 'referee', {
        definitionCode: 'sin-bin',
        segmentId,
        occurredAt: Date.now(),
        side: entrantIds[0],
      });
      expect(recorded.statusCode).toBe(201);
      const timerId = (recorded.json() as { eventId: string }).eventId;

      const live = await request('GET', publicLiveUrl());
      expect(live.statusCode).toBe(200);
      const data = live.json() as {
        matches: {
          matchId: string;
          activePenalties?: { timerId: string; entrantId: string; remainingSeconds: number }[];
        }[];
      };
      const match = data.matches.find((m) => m.matchId === matchId);
      expect(match?.activePenalties).toEqual([
        expect.objectContaining({ timerId, entrantId: entrantIds[0] }),
      ]);
      expect(match?.activePenalties?.[0]?.remainingSeconds).toBeLessThanOrEqual(180);
      expect(match?.activePenalties?.[0]?.remainingSeconds).toBeGreaterThan(170);

      expect(
        (await new OutboxReader(scratch.db).pending()).filter(
          (event) => event.entityId === matchId && event.eventType === 'match.console-projection',
        ),
      ).toHaveLength(outboxBefore + 1);

      const resolve = await request(
        'POST',
        `${consoleBase()}/timers/${timerId}/resolve`,
        'referee',
      );
      expect(resolve.statusCode).toBe(201);
      expect(
        (await new AuditReader(scratch.db).historyFor('match-timer', timerId)).some(
          (entry) => entry.action === 'match-timer.resolved',
        ),
      ).toBe(true);

      const liveAfterResolution = await request('GET', publicLiveUrl());
      const dataAfterResolution = liveAfterResolution.json() as {
        matches: { matchId: string; activePenalties?: unknown }[];
      };
      expect(dataAfterResolution.matches.find((m) => m.matchId === matchId)).not.toHaveProperty(
        'activePenalties',
      );
    });

    it('drops a penalty from the public live projection once its declared duration expires, with no manual resolution', async () => {
      const backdatedRecording = await request('POST', `${consoleBase()}/events`, 'referee', {
        definitionCode: 'sin-bin',
        segmentId,
        // Recorded as if it happened well past its own 180-second duration.
        occurredAt: Date.now() - 200_000,
        side: entrantIds[1],
      });
      expect(backdatedRecording.statusCode).toBe(201);

      const live = await request('GET', publicLiveUrl());
      const data = live.json() as {
        matches: { matchId: string; activePenalties?: unknown }[];
      };
      expect(data.matches.find((m) => m.matchId === matchId)).not.toHaveProperty('activePenalties');
    });
  });
});
