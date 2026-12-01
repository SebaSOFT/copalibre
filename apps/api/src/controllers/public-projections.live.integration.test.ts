import type { INestApplication } from '@nestjs/common';
import { footballDescriptor } from '@copalibre/domain';
import {
  CompetitionRepository,
  ScheduleRepository,
  TournamentRepository,
  newId,
  withTransaction,
  type Database,
} from '@copalibre/persistence';
import {
  seedScheduledTournament,
  scheduleAudit,
} from '../../../../packages/persistence/src/test-support/scheduled-tournament.js';
import type { Kysely } from 'kysely';
import {
  buildPublicProjectionsApp,
  seedPublicProjectionTournaments,
  type PublicProjectionsApp,
} from './public-projections.integration-fixtures.js';

let app: INestApplication;
let scratch: PublicProjectionsApp['scratch'];
let organizationId = '';
let request: PublicProjectionsApp['request'];
let publishedTournament: Awaited<
  ReturnType<typeof seedPublicProjectionTournaments>
>['publishedTournament'];

beforeAll(async () => {
  ({ app, scratch, organizationId, request } = await buildPublicProjectionsApp());
  const seeded = await seedPublicProjectionTournaments(scratch, organizationId);
  publishedTournament = seeded.publishedTournament;
});

afterAll(async () => {
  await app?.close();
  await scratch?.drop();
});

describe('public projections routes', () => {
  it('returns real data with entrant names resolved for published tournament', async () => {
    const response = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/tournaments/${publishedTournament.alias}/overview`,
    });
    expect(response.statusCode).toBe(200);
    const data = JSON.parse(response.payload as string);
    expect(data.tournamentAlias).toBe(publishedTournament.alias);
    expect(data.organizationAlias).toBe('liga-orbital');
    expect(data.disciplineImages).toEqual([{ key: 'modules/football/1.0.0/football-01.jpg' }]);
    expect(data.disciplineName).toBe('Football');
    expect(data.localizedDisciplineName).toMatchObject({ en: 'Football', es: 'Fútbol' });
    expect(Array.isArray(data.matches)).toBe(true);
    expect(data.status).toBeDefined();
  });

  it('includes persisted in-progress matches on the public live route', async () => {
    const competition = new CompetitionRepository(scratch.db);
    const { liveMatchId, scheduledMatchId } = await withTransaction(
      scratch.db as Kysely<Database>,
      async (uow) => {
        const stage = await competition.createStageInTournament(uow, {
          tournamentId: publishedTournament.tournamentId,
          number: 98,
          name: 'Live read stage',
          format: 'single-elimination',
          organizationId,
          actor: 'user:seed',
          authorizationContext: 'seed',
        });
        const fixtures = await competition.createFixtures(uow, {
          stageId: stage.stageId,
          fixtures: [{ round: 1 }, { round: 1 }],
          organizationId,
          actor: 'user:seed',
          authorizationContext: 'seed',
        });
        const liveFixture = fixtures[0];
        const scheduledFixture = fixtures[1];
        if (!liveFixture || !scheduledFixture) throw new Error('Expected two fixtures');
        const liveMatch = await competition.createMatch(uow, {
          fixtureId: liveFixture.fixtureId,
          number: 1,
          organizationId,
          actor: 'user:seed',
          authorizationContext: 'seed',
        });
        const scheduledMatch = await competition.createMatch(uow, {
          fixtureId: scheduledFixture.fixtureId,
          number: 2,
          organizationId,
          actor: 'user:seed',
          authorizationContext: 'seed',
        });
        await uow.tx
          .updateTable('matches')
          .set({ status: 'in-progress' })
          .where('match_id', '=', liveMatch.matchId)
          .execute();
        const half = await competition.createSegment(uow, {
          matchId: liveMatch.matchId,
          type: 'half',
          number: 1,
          organizationId,
          actor: 'user:seed',
          authorizationContext: 'seed',
        });
        await competition.setSegmentState(uow, {
          segmentId: half.segmentId,
          state: 'active',
          organizationId,
          actor: 'user:seed',
          authorizationContext: 'seed',
        });
        return { liveMatchId: liveMatch.matchId, scheduledMatchId: scheduledMatch.matchId };
      },
    );

    const response = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/tournaments/${publishedTournament.alias}/live`,
    });
    expect(response.statusCode).toBe(200);
    const data = JSON.parse(response.payload as string) as {
      matches: { matchId: string; state: string }[];
    };
    expect(data.matches).toContainEqual(
      expect.objectContaining({
        matchId: liveMatchId,
        state: 'live',
        stageOrdinal: 1,
        segments: [
          expect.objectContaining({ number: 1, type: 'half', timed: true, state: 'active' }),
        ],
      }),
    );
    expect(data.matches.map((match) => match.matchId)).not.toContain(scheduledMatchId);
  });
});

/**
 * The public match report says whether its page should follow the match stream: `tracksLiveIndicators`
 * is set for every status when the discipline shows a counter or declares a timed penalty, and absent
 * otherwise, so a discipline with neither never polls. The report always names its match.
 */
describe('public match report stream tracking', () => {
  it('names the match and omits tracksLiveIndicators when the discipline shows no counter and has no timed penalty', async () => {
    const alias = 'copa-sin-contadores';
    const audit = { actor: 'user:seed', authorizationContext: 'seed' } as const;
    const tournaments = new TournamentRepository(scratch.db);
    const competition = new CompetitionRepository(scratch.db);
    const descriptorId = newId();
    const descriptor = footballDescriptor({ descriptorId, alias: `football-${descriptorId}` });

    const tournamentId = await withTransaction(scratch.db as Kysely<Database>, async (uow) => {
      await tournaments.saveDescriptor(uow, descriptor, { organizationId, ...audit });
      const tournament = await tournaments.create(uow, {
        organizationId,
        alias,
        name: 'Copa Sin Contadores',
        descriptor,
        ...audit,
      });
      const stage = await competition.createStageInTournament(uow, {
        tournamentId: tournament.tournamentId,
        number: 1,
        name: 'Regular',
        format: 'round-robin',
        organizationId,
        ...audit,
      });
      const [fixture] = await competition.createFixtures(uow, {
        stageId: stage.stageId,
        fixtures: [{ round: 1 }],
        organizationId,
        ...audit,
      });
      await competition.createMatch(uow, {
        fixtureId: fixture?.fixtureId ?? '',
        number: 1,
        organizationId,
        ...audit,
      });
      return tournament.tournamentId;
    });
    // Publishing reads the tournament back, so it runs in a transaction of its own.
    await withTransaction(scratch.db as Kysely<Database>, (uow) =>
      tournaments.publish(uow, { tournamentId, organizationId, ...audit }),
    );

    const response = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/tournaments/${alias}/stages/1/matches/1`,
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as Record<string, unknown>;
    expect(typeof body.matchId).toBe('string');
    expect(body).not.toHaveProperty('tracksLiveIndicators');
    expect(body).not.toHaveProperty('counters');
  });
});

describe('reschedule propagation on public projections', () => {
  it('projects the same previous placement on overview, matches view and report, clearing it once play starts', async () => {
    const seeded = await seedScheduledTournament(scratch.db, organizationId, 'copa-reprogramada');
    const schedules = new ScheduleRepository(scratch.db);
    const place = (slotId: string) =>
      withTransaction(scratch.db, (uow) =>
        schedules.publishSchedule(uow, {
          organizationId,
          ...scheduleAudit,
          assignments: [{ matchId: seeded.matchId, slotId }],
          reason: { text: 'Cambio de cancha' },
        }),
      );
    const base = '/api/organizations/liga-orbital/tournaments/copa-reprogramada';
    await place(seeded.first.slotId);
    let report = await request({ method: 'GET', url: `${base}/stages/1/matches/1` });
    expect(report.statusCode).toBe(200);
    expect(report.json().rescheduledFrom).toBeNull();
    await place(seeded.second.slotId);
    for (const route of ['overview', 'matches-view', 'stages/1/matches/1']) {
      const response = await request({ method: 'GET', url: `${base}/${route}` });
      expect(response.statusCode).toBe(200);
      const body = response.json();
      const match =
        body.matches?.find((entry: { matchId: string }) => entry.matchId === seeded.matchId) ??
        body;
      expect(match.scheduleVersion).toBe(2);
      expect(match.rescheduledFrom).toEqual({
        startsAt: seeded.first.startsAt,
        venue: { alias: 'copa-reprogramada-court-1', name: 'Cancha 1' },
      });
    }
    await scratch.db
      .updateTable('matches')
      .set({ status: 'in-progress' })
      .where('match_id', '=', seeded.matchId)
      .execute();
    report = await request({ method: 'GET', url: `${base}/stages/1/matches/1` });
    expect(report.json().rescheduledFrom).toBeNull();
    const live = await request({ method: 'GET', url: `${base}/live` });
    expect(live.json().matches[0].rescheduledFrom).toBeNull();
  });
});
