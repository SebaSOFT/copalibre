import type { INestApplication } from '@nestjs/common';
import { footballDescriptor } from '@copalibre/domain';
import {
  CompetitionRepository,
  TournamentRepository,
  EnrollmentRepository,
  ObjectMetadataRepository,
  newId,
  withTransaction,
  type Database,
} from '@copalibre/persistence';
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

beforeAll(async () => {
  ({ app, scratch, organizationId, request } = await buildPublicProjectionsApp());
  await seedPublicProjectionTournaments(scratch, organizationId);
});

afterAll(async () => {
  await app?.close();
  await scratch?.drop();
});

describe('public projections routes', () => {
  it("shows a merged-strategy ruleset field's full effective value, not the raw override delta", async () => {
    const tournaments = new TournamentRepository(scratch.db);
    const descriptor = {
      ...footballDescriptor(),
      images: [{ key: 'modules/football/1.0.0/football-01.jpg' }],
    };
    const created = await withTransaction(scratch.db as Kysely<Database>, async (uow) => {
      const tournament = await tournaments.create(uow, {
        organizationId,
        alias: 'copa-public-merged-ruleset',
        name: 'Copa Public Merged Ruleset',
        descriptor,
        actor: 'user:seed',
        authorizationContext: 'seed',
      });
      await tournaments.createRuleset(uow, {
        tournamentId: tournament.tournamentId,
        organizationId,
        descriptor,
        overrides: { tiebreakers: ['golden-goal'] },
        actor: 'user:seed',
        authorizationContext: 'seed',
      });
      return tournament;
    });
    const published = await withTransaction(scratch.db as Kysely<Database>, async (uow) =>
      tournaments.publish(uow, {
        tournamentId: created.tournamentId,
        organizationId,
        actor: 'user:seed',
        authorizationContext: 'seed',
      }),
    );

    const response = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/tournaments/${published.alias}/overview`,
    });
    expect(response.statusCode).toBe(200);
    const data = JSON.parse(response.payload as string);
    expect(data.ruleset.tiebreakers).toBe('points,score-difference,goals-for,golden-goal');
  });

  it('lists the discipline defaults, with standard labels, for a tournament that overrides nothing', async () => {
    const tournaments = new TournamentRepository(scratch.db);
    const descriptor = footballDescriptor();
    const created = await withTransaction(scratch.db as Kysely<Database>, async (uow) =>
      tournaments.create(uow, {
        organizationId,
        alias: 'copa-public-default-ruleset',
        name: 'Copa Public Default Ruleset',
        descriptor,
        actor: 'user:seed',
        authorizationContext: 'seed',
      }),
    );
    const published = await withTransaction(scratch.db as Kysely<Database>, async (uow) =>
      tournaments.publish(uow, {
        tournamentId: created.tournamentId,
        organizationId,
        actor: 'user:seed',
        authorizationContext: 'seed',
      }),
    );

    const response = await request({
      method: 'GET',
      url: `/api/organizations/liga-orbital/tournaments/${published.alias}/overview`,
    });
    const data = JSON.parse(response.payload as string);
    expect(Object.keys(data.ruleset).length).toBeGreaterThan(0);
    expect(data.ruleset['scoring.pointsPerWin']).toBe('3');
    expect(data.rulesetLabels['scoring.pointsPerWin']).toMatchObject({ es: 'Puntos Por Victoria' });
    expect(Object.keys(data.ruleset).some((key) => key.startsWith('registration.'))).toBe(false);
  });

  describe('competition context labels and drawn winner projection', () => {
    it('returns stageName, zoneName, groupName, round and winnerEntrantId across report, bracket, overview, matches-view, and live', async () => {
      const tournaments = new TournamentRepository(scratch.db);
      const competition = new CompetitionRepository(scratch.db);
      const enrollments = new EnrollmentRepository(scratch.db);
      const descriptor = footballDescriptor();
      const audit = { actor: 'user:seed', authorizationContext: 'seed' } as const;

      const created = await withTransaction(scratch.db as Kysely<Database>, (uow) =>
        tournaments.create(uow, {
          organizationId,
          alias: 'copa-contexto-etiquetas',
          name: 'Copa Contexto Etiquetas',
          descriptor,
          ...audit,
        }),
      );
      await withTransaction(scratch.db as Kysely<Database>, (uow) =>
        tournaments.publish(uow, { tournamentId: created.tournamentId, organizationId, ...audit }),
      );

      const setup = await withTransaction(scratch.db as Kysely<Database>, async (uow) => {
        const register = async (alias: string): Promise<string> => {
          const team = await enrollments.createTeam(uow, {
            organizationId,
            alias: `ctx-${alias}`,
            name: `Team ${alias}`,
            ...audit,
          });
          const entrant = await enrollments.registerEntrant(uow, {
            tournamentId: created.tournamentId,
            organizationId,
            entrantRef: { kind: 'team', teamId: team.teamId },
            ...audit,
          });
          return entrant.entrantId;
        };
        const [e1, e2, e3, e4] = await Promise.all([
          register('1'),
          register('2'),
          register('3'),
          register('4'),
        ]);

        // Stage 1: Group stage with implicit zone + explicit group "Grupo A"
        const groupStage = await competition.createStageInTournament(uow, {
          tournamentId: created.tournamentId,
          number: 1,
          name: 'Fase de grupos',
          format: 'round-robin',
          organizationId,
          ...audit,
        });
        const implicitZone = await competition.createZone(uow, {
          stageId: groupStage.stageId,
          number: 1,
          name: 'Zona única',
          organizationId,
          ...audit,
        });
        const groupA = await competition.createGroup(uow, {
          zoneId: implicitZone.zoneId,
          number: 1,
          name: 'Grupo A',
          organizationId,
          ...audit,
        });
        const [groupFixture] = await competition.createFixtures(uow, {
          stageId: groupStage.stageId,
          fixtures: [
            {
              round: 1,
              zoneId: implicitZone.zoneId,
              groupId: groupA.groupId,
              homeEntrantId: e1,
              awayEntrantId: e2,
            },
          ],
          organizationId,
          ...audit,
        });
        if (!groupFixture) throw new Error('Expected group fixture');
        const groupMatch = await competition.createMatch(uow, {
          fixtureId: groupFixture.fixtureId,
          number: 1,
          organizationId,
          ...audit,
        });
        await uow.tx
          .updateTable('matches')
          .set({ status: 'in-progress' })
          .where('match_id', '=', groupMatch.matchId)
          .execute();

        // Stage 2: Persisted-graph Cup stage with explicit zone "Copa Oro" and no explicit group
        const cupStage = await competition.createStageInTournament(uow, {
          tournamentId: created.tournamentId,
          number: 2,
          name: 'Copas',
          format: 'single-elimination',
          organizationId,
          ...audit,
        });
        const goldZone = await competition.createZone(uow, {
          stageId: cupStage.stageId,
          number: 1,
          name: 'Copa Oro',
          organizationId,
          ...audit,
        });
        await competition.publishFixturePlans(uow, {
          stageId: cupStage.stageId,
          plans: [
            {
              zoneId: goldZone.zoneId,
              nodes: [
                {
                  nodeKey: 'SE-R1-M1',
                  bracket: 'winners',
                  round: 1,
                  position: 1,
                  sides: [
                    { kind: 'entrant', entrantId: e1, seed: 1 },
                    { kind: 'entrant', entrantId: e2, seed: 2 },
                  ],
                  seriesSpan: 1,
                },
                {
                  nodeKey: 'SE-R1-M2',
                  bracket: 'winners',
                  round: 1,
                  position: 2,
                  sides: [
                    { kind: 'entrant', entrantId: e3, seed: 3 },
                    { kind: 'entrant', entrantId: e4, seed: 4 },
                  ],
                  seriesSpan: 1,
                },
                {
                  nodeKey: 'SE-R2-M1',
                  bracket: 'winners',
                  round: 2,
                  position: 1,
                  sides: [
                    { kind: 'winner-of', matchId: 'SE-R1-M1' },
                    { kind: 'winner-of', matchId: 'SE-R1-M2' },
                  ],
                  seriesSpan: 1,
                },
              ],
            },
          ],
          organizationId,
          ...audit,
        });

        const cupFixtures = await uow.tx
          .selectFrom('fixtures')
          .select(['fixture_id', 'node_key'])
          .where('stage_id', '=', cupStage.stageId)
          .execute();
        const semi1Fixture = cupFixtures.find((f) => f.node_key === 'SE-R1-M1');
        const semi2Fixture = cupFixtures.find((f) => f.node_key === 'SE-R1-M2');
        if (!semi1Fixture || !semi2Fixture) throw new Error('Expected cup fixtures');
        await uow.tx
          .updateTable('fixtures')
          .set({ home_entrant_id: e1, away_entrant_id: e2 })
          .where('fixture_id', '=', semi1Fixture.fixture_id)
          .execute();
        await uow.tx
          .updateTable('fixtures')
          .set({ home_entrant_id: e3, away_entrant_id: e4 })
          .where('fixture_id', '=', semi2Fixture.fixture_id)
          .execute();

        const semi1Match = await uow.tx
          .selectFrom('matches')
          .select('match_id')
          .where('fixture_id', '=', semi1Fixture.fixture_id)
          .executeTakeFirstOrThrow();
        const semi2Match = await uow.tx
          .selectFrom('matches')
          .select('match_id')
          .where('fixture_id', '=', semi2Fixture.fixture_id)
          .executeTakeFirstOrThrow();

        await competition.recordResult(uow, {
          matchId: semi1Match.match_id,
          result: {
            sides: [
              { entrantId: e1, statistics: { goals: 3 } },
              { entrantId: e2, statistics: { goals: 3 } },
            ],
            winnerEntrantId: e2,
            recordedAt: '2026-01-01T12:00:00.000Z',
          },
          organizationId,
          ...audit,
        });

        // Non-finalized match carrying an in-progress result must still omit winnerEntrantId.
        await uow.tx
          .updateTable('matches')
          .set({
            status: 'in-progress',
            result: JSON.stringify({
              sides: [
                { entrantId: e3, statistics: { goals: 1 } },
                { entrantId: e4, statistics: { goals: 1 } },
              ],
              winnerEntrantId: e3,
            }),
          })
          .where('match_id', '=', semi2Match.match_id)
          .execute();

        // Stage 3: Generated-graph elimination stage to verify generated bracket winnerEntrantId.
        const genStage = await competition.createStageInTournament(uow, {
          tournamentId: created.tournamentId,
          number: 3,
          name: 'Desempate',
          format: 'single-elimination',
          organizationId,
          ...audit,
        });
        const genZone = await competition.createZone(uow, {
          stageId: genStage.stageId,
          number: 1,
          name: 'Copa Plata',
          organizationId,
          ...audit,
        });
        const [genFix] = await competition.createFixtures(uow, {
          stageId: genStage.stageId,
          fixtures: [{ round: 1, zoneId: genZone.zoneId, homeEntrantId: e1, awayEntrantId: e2 }],
          organizationId,
          ...audit,
        });
        if (!genFix) throw new Error('Expected generated stage fixture');
        const genMatch = await competition.createMatch(uow, {
          fixtureId: genFix.fixtureId,
          number: 1,
          organizationId,
          ...audit,
        });
        await competition.recordResult(uow, {
          matchId: genMatch.matchId,
          result: {
            sides: [
              { entrantId: e1, statistics: { goals: 1 } },
              { entrantId: e2, statistics: { goals: 1 } },
            ],
            winnerEntrantId: e1,
            recordedAt: '2026-01-02T12:00:00.000Z',
          },
          organizationId,
          ...audit,
        });

        return { e1, e2, groupMatchId: groupMatch.matchId, semi1MatchId: semi1Match.match_id };
      });

      const root = `/api/organizations/liga-orbital/tournaments/${created.alias}`;
      const [groupReportRes, cupBracketRes, genBracketRes, overviewRes, liveRes, mvRes] =
        await Promise.all([
          request({ method: 'GET', url: `${root}/stages/1/matches/1` }),
          request({ method: 'GET', url: `${root}/stages/2/bracket` }),
          request({ method: 'GET', url: `${root}/stages/3/bracket` }),
          request({ method: 'GET', url: `${root}/overview` }),
          request({ method: 'GET', url: `${root}/live` }),
          request({ method: 'GET', url: `${root}/matches-view` }),
        ]);

      expect(groupReportRes.statusCode).toBe(200);
      const groupReport = groupReportRes.json();
      expect(groupReport.stageName).toBe('Fase de grupos');
      expect(groupReport.groupName).toBe('Grupo A');
      expect(groupReport.zoneName).toBeUndefined();
      expect(groupReport.winnerEntrantId).toBeUndefined();

      expect(cupBracketRes.statusCode).toBe(200);
      const cupBracket = cupBracketRes.json();
      const semi1Node = cupBracket.zones[0].matches.find(
        (m: { matchId: string }) => m.matchId === 'SE-R1-M1',
      );
      const semi2Node = cupBracket.zones[0].matches.find(
        (m: { matchId: string }) => m.matchId === 'SE-R1-M2',
      );
      const finalNode = cupBracket.zones[0].matches.find(
        (m: { matchId: string }) => m.matchId === 'SE-R2-M1',
      );
      expect(semi1Node.winnerEntrantId).toBe(setup.e2);
      expect(semi2Node.winnerEntrantId).toBeUndefined();
      expect(finalNode.winnerEntrantId).toBeUndefined();

      const cupReport1Res = await request({
        method: 'GET',
        url: `${root}/stages/2/matches/${semi1Node.matchNumber}`,
      });
      expect(cupReport1Res.statusCode).toBe(200);
      const cupReport1 = cupReport1Res.json();
      expect(cupReport1.stageName).toBe('Copas');
      expect(cupReport1.zoneName).toBe('Copa Oro');
      expect(cupReport1.groupName).toBeUndefined();
      expect(cupReport1.winnerEntrantId).toBe(setup.e2);

      const cupReport2Res = await request({
        method: 'GET',
        url: `${root}/stages/2/matches/${semi2Node.matchNumber}`,
      });
      expect(cupReport2Res.statusCode).toBe(200);
      expect(cupReport2Res.json().winnerEntrantId).toBeUndefined();

      expect(genBracketRes.statusCode).toBe(200);
      expect(genBracketRes.json().zones[0].matches[0].winnerEntrantId).toBe(setup.e1);

      expect(overviewRes.statusCode).toBe(200);
      const overviewMatches = overviewRes.json().matches as {
        matchId: string;
        stageName?: string;
        zoneName?: string;
        groupName?: string;
      }[];
      expect(overviewMatches.find((m) => m.matchId === setup.groupMatchId)).toMatchObject({
        stageName: 'Fase de grupos',
        groupName: 'Grupo A',
      });
      expect(overviewMatches.find((m) => m.matchId === setup.semi1MatchId)).toMatchObject({
        stageName: 'Copas',
        zoneName: 'Copa Oro',
      });

      expect(liveRes.statusCode).toBe(200);
      const liveMatches = liveRes.json().matches as {
        matchId: string;
        stageName?: string;
        zoneName?: string;
        groupName?: string;
        round?: number;
      }[];
      const liveGroupMatch = liveMatches.find((m) => m.matchId === setup.groupMatchId);
      expect(liveGroupMatch).toMatchObject({
        stageName: 'Fase de grupos',
        groupName: 'Grupo A',
        round: 1,
      });
      expect(liveGroupMatch?.zoneName).toBeUndefined();

      expect(mvRes.statusCode).toBe(200);
      const mvMatches = mvRes.json().matches as {
        matchId: string;
        stageName?: string;
        zoneName?: string;
        groupName?: string;
      }[];
      expect(mvMatches.find((m) => m.matchId === setup.semi1MatchId)).toMatchObject({
        stageName: 'Copas',
        zoneName: 'Copa Oro',
      });
    });
  });

  describe('stage bracket projection', () => {
    it('projects one correctly-scoped bracket per zone, with no cross-zone round/position collision', async () => {
      // Reproduces the shape that surfaced the bug: 2 parallel zones in one
      // single-elimination stage, both with a round-1/position-1 fixture —
      // before the fix, `bracket()` generated one flat graph from every
      // zone's entrants combined and matched real data by `round:position`
      // alone, so both zones' round-1/position-1 nodes collided and were
      // dropped as "ambiguous" (real entrant/status data never attached).
      const tournaments = new TournamentRepository(scratch.db);
      const competition = new CompetitionRepository(scratch.db);
      const enrollments = new EnrollmentRepository(scratch.db);
      const descriptor = footballDescriptor();
      const audit = { actor: 'user:seed', authorizationContext: 'seed' } as const;

      const created = await withTransaction(scratch.db as Kysely<Database>, (uow) =>
        tournaments.create(uow, {
          organizationId,
          alias: 'copa-multizona-bracket',
          name: 'Copa Multizona Bracket',
          descriptor,
          ...audit,
        }),
      );
      await withTransaction(scratch.db as Kysely<Database>, (uow) =>
        tournaments.publish(uow, { tournamentId: created.tournamentId, organizationId, ...audit }),
      );

      const { goldWinner, goldEmblemObjectId } = await withTransaction(
        scratch.db as Kysely<Database>,
        async (uow) => {
          async function team(
            alias: string,
            name: string,
          ): Promise<{ entrantId: string; clubId: string }> {
            const club = await enrollments.createClub(uow, {
              organizationId,
              alias: `club-${alias}`,
              name: `Club ${name}`,
              actor: 'user:seed',
              authorizationContext: 'seed',
            });
            const registeredTeam = await enrollments.createTeam(uow, {
              organizationId,
              alias: `team-${alias}`,
              name,
              clubId: club.clubId,
              ...audit,
            });
            const entrant = await enrollments.registerEntrant(uow, {
              tournamentId: created.tournamentId,
              organizationId,
              entrantRef: { kind: 'team', teamId: registeredTeam.teamId },
              ...audit,
            });
            return { entrantId: entrant.entrantId, clubId: club.clubId };
          }

          const stage = await competition.createStageInTournament(uow, {
            tournamentId: created.tournamentId,
            number: 1,
            name: 'Playoffs Multizona',
            format: 'single-elimination',
            organizationId,
            ...audit,
          });

          // Both zones must exist before any fixture (createZone refuses once the stage has
          // fixtures), matching this file's own setup convention above.
          const gold = await competition.createZone(uow, {
            stageId: stage.stageId,
            number: 1,
            name: 'Copa de Oro',
            organizationId,
            ...audit,
          });
          const silver = await competition.createZone(uow, {
            stageId: stage.stageId,
            number: 2,
            name: 'Copa de Plata',
            organizationId,
            ...audit,
          });

          const [goldA, goldB, silverA, silverB] = await Promise.all([
            team('gold-a', 'Gold A'),
            team('gold-b', 'Gold B'),
            team('silver-a', 'Silver A'),
            team('silver-b', 'Silver B'),
          ]);

          const emblemObject = await new ObjectMetadataRepository(scratch.db).save(uow, {
            organizationId,
            profile: 'filesystem',
            storageKey: `organizations/${organizationId}/gold-a-emblem`,
            contentType: 'image/png',
            sizeBytes: 1024,
            uploadedBy: 'user:seed',
          });
          const goldEmblemObjectId = emblemObject.objectId;
          await enrollments.updateClub(uow, {
            clubId: goldA.clubId,
            organizationId,
            emblemObjectId: goldEmblemObjectId,
            ...audit,
          });

          // Both zones' terminal (only) round is round 1, position 1 — the exact collision shape.
          await competition.createFixtures(uow, {
            stageId: stage.stageId,
            fixtures: [
              {
                round: 1,
                homeEntrantId: goldA.entrantId,
                awayEntrantId: goldB.entrantId,
                zoneId: gold.zoneId,
              },
              {
                round: 1,
                homeEntrantId: silverA.entrantId,
                awayEntrantId: silverB.entrantId,
                zoneId: silver.zoneId,
              },
            ],
            organizationId,
            ...audit,
          });

          return { goldWinner: goldA, goldEmblemObjectId };
        },
      );

      const response = await request({
        method: 'GET',
        url: `/api/organizations/liga-orbital/tournaments/${created.alias}/stages/1/bracket`,
      });

      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body.zones).toHaveLength(2);

      const goldZone = body.zones.find((z: { zoneName?: string }) => z.zoneName === 'Copa de Oro');
      const silverZone = body.zones.find(
        (z: { zoneName?: string }) => z.zoneName === 'Copa de Plata',
      );
      expect(goldZone).toBeDefined();
      expect(silverZone).toBeDefined();

      // Neither zone's round-1/position-1 node is dropped as ambiguous: both resolve to real
      // entrants, not TBD placeholders, despite sharing round/position with the other zone.
      for (const zone of [goldZone, silverZone]) {
        expect(zone.matches).toHaveLength(1);
        const node = zone.matches[0];
        expect(node.round).toBe(1);
        expect(node.position).toBe(1);
        for (const slot of node.slots) {
          expect(slot.kind).toBe('entrant');
          expect(slot.entrantId).toEqual(expect.any(String));
        }
      }

      // The entrant with a recorded club emblem carries it through; the sibling entrant (no
      // emblem) carries neither field.
      const goldSlot = goldZone.matches[0].slots.find(
        (s: { entrantId?: string }) => s.entrantId === goldWinner.entrantId,
      );
      expect(goldSlot.clubId).toBe(goldWinner.clubId);
      expect(goldSlot.emblemObjectId).toBe(goldEmblemObjectId);
      const otherGoldSlot = goldZone.matches[0].slots.find(
        (s: { entrantId?: string }) => s.entrantId !== goldWinner.entrantId,
      );
      expect(otherGoldSlot.emblemObjectId).toBeUndefined();
    });

    it('draws a placement game as its own branch and keeps it off the generated final', async () => {
      const tournaments = new TournamentRepository(scratch.db);
      const competition = new CompetitionRepository(scratch.db);
      const enrollments = new EnrollmentRepository(scratch.db);
      const descriptor = footballDescriptor();
      const audit = { actor: 'user:seed', authorizationContext: 'seed' } as const;

      const created = await withTransaction(scratch.db as Kysely<Database>, (uow) =>
        tournaments.create(uow, {
          organizationId,
          alias: 'copa-placement-bracket',
          name: 'Copa Placement Bracket',
          descriptor,
          ...audit,
        }),
      );
      await withTransaction(scratch.db as Kysely<Database>, (uow) =>
        tournaments.publish(uow, { tournamentId: created.tournamentId, organizationId, ...audit }),
      );

      const entrants = await withTransaction(scratch.db as Kysely<Database>, async (uow) => {
        const register = async (alias: string): Promise<string> => {
          const team = await enrollments.createTeam(uow, {
            organizationId,
            alias: `team-${alias}`,
            name: `Team ${alias}`,
            ...audit,
          });
          const entrant = await enrollments.registerEntrant(uow, {
            tournamentId: created.tournamentId,
            organizationId,
            entrantRef: { kind: 'team', teamId: team.teamId },
            ...audit,
          });
          return entrant.entrantId;
        };
        const [a, b, c, d] = [
          await register('pa'),
          await register('pb'),
          await register('pc'),
          await register('pd'),
        ] as [string, string, string, string];
        const stage = await competition.createStageInTournament(uow, {
          tournamentId: created.tournamentId,
          number: 1,
          name: 'Copa con puestos',
          format: 'single-elimination',
          organizationId,
          ...audit,
        });
        const zone = await competition.createZone(uow, {
          stageId: stage.stageId,
          number: 1,
          name: 'Copa Unica',
          organizationId,
          ...audit,
        });
        // Two semi-finals, then a final and a third-place game in the same round. Fixtures are
        // matched to the graph by round and position, so the placement game must not take the
        // final's place even though it is created first.
        await competition.createFixtures(uow, {
          stageId: stage.stageId,
          fixtures: [
            { round: 1, homeEntrantId: a, awayEntrantId: b, zoneId: zone.zoneId },
            { round: 1, homeEntrantId: c, awayEntrantId: d, zoneId: zone.zoneId },
            { round: 2, homeEntrantId: b, awayEntrantId: d, zoneId: zone.zoneId, role: 'place-3' },
            { round: 2, homeEntrantId: a, awayEntrantId: c, zoneId: zone.zoneId },
          ],
          organizationId,
          ...audit,
        });
        return { a, b, c, d };
      });

      const response = await request({
        method: 'GET',
        url: `/api/organizations/liga-orbital/tournaments/${created.alias}/stages/1/bracket`,
      });
      expect(response.statusCode).toBe(200);
      const zone = response.json().zones[0];
      expect(zone.matches).toHaveLength(4);

      const final = zone.matches.find((m: { matchId: string }) => m.matchId === 'SE-R2-M1');
      expect(final.slots.map((slot: { entrantId: string }) => slot.entrantId)).toEqual([
        entrants.a,
        entrants.c,
      ]);

      const placement = zone.matches.find((m: { role?: string }) => m.role === 'place-3');
      expect(placement).toMatchObject({ bracket: 'placement', round: 2, position: 1 });
      expect(placement.slots.map((slot: { entrantId: string }) => slot.entrantId)).toEqual([
        entrants.b,
        entrants.d,
      ]);
      expect(placement.matchNumber).toEqual(expect.any(Number));
    });

    it('gives every zone a distinct, stage-wide matchNumber that matchReport() resolves back to the same match', async () => {
      const response = await request({
        method: 'GET',
        url: `/api/organizations/liga-orbital/tournaments/copa-multizona-bracket/stages/1/bracket`,
      });
      expect(response.statusCode).toBe(200);
      const body = response.json();
      const goldZone = body.zones.find((z: { zoneName?: string }) => z.zoneName === 'Copa de Oro');
      const silverZone = body.zones.find(
        (z: { zoneName?: string }) => z.zoneName === 'Copa de Plata',
      );

      // Both zones' terminal round-1/position-1 node would carry the same
      // synthesized number if it were still derived per zone (each zone's
      // own graph restarts at round 1, position 1) — the fix is that the
      // server now attaches a real, stage-wide ordinal instead.
      const goldNumber = goldZone.matches[0].matchNumber;
      const silverNumber = silverZone.matches[0].matchNumber;
      expect(goldNumber).toEqual(expect.any(Number));
      expect(silverNumber).toEqual(expect.any(Number));
      expect(goldNumber).not.toBe(silverNumber);

      const goldEntrantIds = goldZone.matches[0].slots.map(
        (s: { entrantId?: string }) => s.entrantId,
      );
      const silverEntrantIds = silverZone.matches[0].slots.map(
        (s: { entrantId?: string }) => s.entrantId,
      );

      const goldReport = await request({
        method: 'GET',
        url: `/api/organizations/liga-orbital/tournaments/copa-multizona-bracket/stages/1/matches/${goldNumber}`,
      });
      expect(goldReport.statusCode).toBe(200);
      const goldReportBody = goldReport.json();
      expect([goldReportBody.homeEntrantId, goldReportBody.awayEntrantId]).toEqual(
        expect.arrayContaining(goldEntrantIds),
      );

      const silverReport = await request({
        method: 'GET',
        url: `/api/organizations/liga-orbital/tournaments/copa-multizona-bracket/stages/1/matches/${silverNumber}`,
      });
      expect(silverReport.statusCode).toBe(200);
      const silverReportBody = silverReport.json();
      expect([silverReportBody.homeEntrantId, silverReportBody.awayEntrantId]).toEqual(
        expect.arrayContaining(silverEntrantIds),
      );
    });
  });

  describe('localized deciding factor, event kinds, and listing discipline name', () => {
    it('scopes decidingFactorCode/Rule to the match pair, includes event definitionCode/labels, and exposes discipline.localizedName', async () => {
      const tournaments = new TournamentRepository(scratch.db);
      const competition = new CompetitionRepository(scratch.db);
      const enrollments = new EnrollmentRepository(scratch.db);
      const audit = { actor: 'user:seed', authorizationContext: 'seed' } as const;
      const db = scratch.db as Kysely<Database>;

      const base = footballDescriptor({
        descriptorId: newId(),
        alias: 'rink-hockey-deciding-factor',
        name: { en: 'Rink Hockey', es: 'Hockey sobre patines' },
      });
      const descriptor = {
        ...base,
        eventDefinitions: base.eventDefinitions.map((def) =>
          def.code === 'goal' ? { ...def, label: { en: 'Goal', es: 'Gol' } } : def,
        ),
        defaults: {
          ...base.defaults,
          tiebreakers: [
            'points',
            {
              statisticCode: 'goal-average',
              label: { en: 'Goal Average', es: 'Promedio de goles' },
              ratio: {
                numerator: 'goals-for',
                denominator: 'goals-against',
                zeroDenominator: 'numerator-only',
              },
            },
          ],
        },
      };

      const { tournament, matchABId, matchACId, matchBCId } = await withTransaction(
        db,
        async (uow) => {
          await tournaments.saveDescriptor(uow, descriptor, { organizationId, ...audit });
          const created = await tournaments.create(uow, {
            organizationId,
            alias: 'copa-deciding-factor-localized',
            name: 'Copa Deciding Factor Localized',
            descriptor,
            ...audit,
          });

          const [teamA, teamB, teamC] = await Promise.all([
            enrollments.createTeam(uow, { organizationId, name: 'Team Alpha', ...audit }),
            enrollments.createTeam(uow, { organizationId, name: 'Team Beta', ...audit }),
            enrollments.createTeam(uow, { organizationId, name: 'Team Gamma', ...audit }),
          ]);
          const [entrantA, entrantB, entrantC] = await Promise.all([
            enrollments.registerEntrant(uow, {
              organizationId,
              tournamentId: created.tournamentId,
              entrantRef: { kind: 'team', teamId: teamA.teamId },
              ...audit,
            }),
            enrollments.registerEntrant(uow, {
              organizationId,
              tournamentId: created.tournamentId,
              entrantRef: { kind: 'team', teamId: teamB.teamId },
              ...audit,
            }),
            enrollments.registerEntrant(uow, {
              organizationId,
              tournamentId: created.tournamentId,
              entrantRef: { kind: 'team', teamId: teamC.teamId },
              ...audit,
            }),
          ]);

          const stage = await competition.createStageInTournament(uow, {
            tournamentId: created.tournamentId,
            number: 1,
            name: 'Grupo 1',
            format: 'round-robin',
            organizationId,
            ...audit,
          });

          const [fixtureAC, fixtureBC, fixtureAB] = await competition.createFixtures(uow, {
            stageId: stage.stageId,
            fixtures: [
              { round: 1, homeEntrantId: entrantA.entrantId, awayEntrantId: entrantC.entrantId },
              { round: 2, homeEntrantId: entrantB.entrantId, awayEntrantId: entrantC.entrantId },
              { round: 3, homeEntrantId: entrantA.entrantId, awayEntrantId: entrantB.entrantId },
            ],
            organizationId,
            ...audit,
          });
          if (!fixtureAC || !fixtureBC || !fixtureAB) throw new Error('Expected three fixtures');

          const matchAC = await competition.createMatch(uow, {
            fixtureId: fixtureAC.fixtureId,
            number: 1,
            organizationId,
            ...audit,
          });
          const matchBC = await competition.createMatch(uow, {
            fixtureId: fixtureBC.fixtureId,
            number: 1,
            organizationId,
            ...audit,
          });
          const matchAB = await competition.createMatch(uow, {
            fixtureId: fixtureAB.fixtureId,
            number: 1,
            organizationId,
            ...audit,
          });

          // A beats C 3-1, B beats C 2-1, A draws B 0-0 -> A and B tie on 4 pts (separated by goal-average 3.0 vs 2.0), C has 0 pts.
          await competition.recordResult(uow, {
            matchId: matchAC.matchId,
            result: {
              sides: [
                {
                  entrantId: entrantA.entrantId,
                  statistics: {
                    points: 3,
                    'goals-for': 3,
                    'goals-against': 1,
                    played: 1,
                    score: 3,
                  },
                },
                {
                  entrantId: entrantC.entrantId,
                  statistics: {
                    points: 0,
                    'goals-for': 1,
                    'goals-against': 3,
                    played: 1,
                    score: 1,
                  },
                },
              ],
              winnerEntrantId: entrantA.entrantId,
              recordedAt: '2026-09-01T12:00:00.000Z',
            },
            organizationId,
            ...audit,
          });
          await competition.recordResult(uow, {
            matchId: matchBC.matchId,
            result: {
              sides: [
                {
                  entrantId: entrantB.entrantId,
                  statistics: {
                    points: 3,
                    'goals-for': 2,
                    'goals-against': 1,
                    played: 1,
                    score: 2,
                  },
                },
                {
                  entrantId: entrantC.entrantId,
                  statistics: {
                    points: 0,
                    'goals-for': 1,
                    'goals-against': 2,
                    played: 1,
                    score: 1,
                  },
                },
              ],
              winnerEntrantId: entrantB.entrantId,
              recordedAt: '2026-09-02T12:00:00.000Z',
            },
            organizationId,
            ...audit,
          });
          await competition.recordResult(uow, {
            matchId: matchAB.matchId,
            result: {
              sides: [
                {
                  entrantId: entrantA.entrantId,
                  statistics: {
                    points: 1,
                    'goals-for': 0,
                    'goals-against': 0,
                    played: 1,
                    score: 0,
                  },
                },
                {
                  entrantId: entrantB.entrantId,
                  statistics: {
                    points: 1,
                    'goals-for': 0,
                    'goals-against': 0,
                    played: 1,
                    score: 0,
                  },
                },
              ],
              recordedAt: '2026-09-03T12:00:00.000Z',
            },
            organizationId,
            ...audit,
          });

          const segment = await competition.createSegment(uow, {
            matchId: matchAC.matchId,
            type: 'half',
            number: 1,
            organizationId,
            ...audit,
          });
          await competition.appendEvent(uow, {
            event: {
              eventId: newId(),
              matchId: matchAC.matchId,
              segmentId: segment.segmentId,
              definitionCode: 'goal',
              occurredAt: '2026-09-01T11:15:00.000Z',
              side: entrantA.entrantId,
              payload: {},
            },
            sequence: 1,
            organizationId,
            ...audit,
          });

          return {
            tournament: created,
            matchABId: matchAB.matchId,
            matchACId: matchAC.matchId,
            matchBCId: matchBC.matchId,
          };
        },
      );

      await withTransaction(db, (uow) =>
        tournaments.publish(uow, {
          tournamentId: tournament.tournamentId,
          organizationId,
          ...audit,
        }),
      );

      const [mvRes, listingRes] = await Promise.all([
        request({
          method: 'GET',
          url: `/api/organizations/liga-orbital/tournaments/${tournament.alias}/matches-view`,
        }),
        request({
          method: 'GET',
          url: '/api/organizations/liga-orbital/public/tournaments',
        }),
      ]);

      expect(mvRes.statusCode).toBe(200);
      const mvBody = JSON.parse(mvRes.payload as string) as {
        matches: {
          matchId: string;
          decidingFactor?: string;
          decidingFactorCode?: string;
          decidingFactorRule?: number;
          latestEvent?: {
            definitionCode: string;
            label: string;
            labels?: Record<string, string>;
          };
        }[];
      };

      expect(mvBody.matches).toHaveLength(3);
      const matchAB = mvBody.matches.find((m) => m.matchId === matchABId);
      const matchAC = mvBody.matches.find((m) => m.matchId === matchACId);
      const matchBC = mvBody.matches.find((m) => m.matchId === matchBCId);

      // Pair separated by goal-average tiebreak carries code, rule, and deprecated string
      expect(matchAB).toMatchObject({
        decidingFactorCode: 'goal-average',
        decidingFactorRule: 2,
        decidingFactor: 'Rule 2 (Goal Average)',
      });

      // Pairs separated by points alone carry no deciding factor fields
      expect(matchAC?.decidingFactorCode).toBeUndefined();
      expect(matchAC?.decidingFactorRule).toBeUndefined();
      expect(matchAC?.decidingFactor).toBeUndefined();
      expect(matchBC?.decidingFactorCode).toBeUndefined();
      expect(matchBC?.decidingFactorRule).toBeUndefined();
      expect(matchBC?.decidingFactor).toBeUndefined();

      // latestEvent carries definitionCode and localized labels
      expect(matchAC?.latestEvent).toMatchObject({
        definitionCode: 'goal',
        label: 'Goal',
        labels: { en: 'Goal', es: 'Gol' },
      });

      // Organization tournament listing carries discipline.localizedName
      expect(listingRes.statusCode).toBe(200);
      const listingBody = JSON.parse(listingRes.payload as string) as {
        tournaments: {
          alias: string;
          discipline: {
            name?: string;
            localizedName?: Record<string, string>;
          };
        }[];
      };
      const listed = listingBody.tournaments.find((t) => t.alias === tournament.alias);
      expect(listed?.discipline.name).toBe('Rink Hockey');
      expect(listed?.discipline.localizedName).toEqual({
        en: 'Rink Hockey',
        es: 'Hockey sobre patines',
      });
    });
  });
});
