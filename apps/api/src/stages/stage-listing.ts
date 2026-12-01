import { sql, type Kysely } from 'kysely';
import { type Database, CompetitionRepository, TournamentRepository } from '@copalibre/persistence';
import type { RequestWithSubject } from '../auth/request-context.js';
import { StageResponse } from '../dto/organization.dto.js';
import { resolveTournament } from '../controllers/standings.controller.js';
import { SUPPORTED_FORMATS } from '@copalibre/domain';

interface StageOperationalStats {
  readonly seeded: boolean;
  readonly resolvedMatches: number;
  readonly totalMatches: number;
  readonly unscheduledMatches: number;
  readonly qualificationPending: boolean;
}

function toCount(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export interface StageMatchStatsRow {
  readonly stageId: string;
  readonly allMatches: unknown;
  readonly totalMatches: unknown;
  readonly resolvedMatches: unknown;
  readonly unscheduledMatches: unknown;
  readonly unsettledMatches: unknown;
}

export interface StagePromotionPlanRow {
  readonly nextStageId: string;
  readonly sourceStageId: string;
  readonly confirmedResolution: unknown;
}

export function foldStageOperationalStats(
  stageIds: readonly string[],
  matchRows: readonly StageMatchStatsRow[],
  planRows: readonly StagePromotionPlanRow[],
): ReadonlyMap<string, StageOperationalStats> {
  const matchByStage = new Map(
    matchRows.map((row) => [
      row.stageId,
      {
        allMatches: toCount(row.allMatches),
        totalMatches: toCount(row.totalMatches),
        resolvedMatches: toCount(row.resolvedMatches),
        unscheduledMatches: toCount(row.unscheduledMatches),
        unsettledMatches: toCount(row.unsettledMatches),
      },
    ]),
  );

  const plansByTargetStage = new Map<
    string,
    { readonly sourceStageId: string; readonly confirmed: boolean }[]
  >();
  for (const row of planRows) {
    const entry = plansByTargetStage.get(row.nextStageId) ?? [];
    entry.push({
      sourceStageId: row.sourceStageId,
      confirmed: row.confirmedResolution !== null,
    });
    plansByTargetStage.set(row.nextStageId, entry);
  }

  const result = new Map<string, StageOperationalStats>();
  for (const stageId of stageIds) {
    const counts = matchByStage.get(stageId);
    const targetingPlans = plansByTargetStage.get(stageId) ?? [];
    const hasUnconfirmedPlan = targetingPlans.some((plan) => !plan.confirmed);
    const sourceStageIds = [...new Set(targetingPlans.map((plan) => plan.sourceStageId))];
    const allSourcesSettled =
      sourceStageIds.length > 0 &&
      sourceStageIds.every((sourceStageId) => {
        const source = matchByStage.get(sourceStageId);
        return source !== undefined && source.allMatches > 0 && source.unsettledMatches === 0;
      });

    result.set(stageId, {
      seeded: (counts?.allMatches ?? 0) > 0,
      resolvedMatches: counts?.resolvedMatches ?? 0,
      totalMatches: counts?.totalMatches ?? 0,
      unscheduledMatches: counts?.unscheduledMatches ?? 0,
      qualificationPending: hasUnconfirmedPlan && allSourcesSettled,
    });
  }

  return result;
}

/**
 * Computes per-stage seeding, match completion, unscheduled count, and pending qualification
 * confirmation across all stages of a tournament in two grouped queries (zero N+1).
 */
async function readStageOperationalStats(
  db: Kysely<Database>,
  stageIds: readonly string[],
): Promise<ReadonlyMap<string, StageOperationalStats>> {
  if (stageIds.length === 0) return new Map();

  const [matchRows, planRows] = await Promise.all([
    db
      .selectFrom('fixtures')
      .innerJoin('matches', 'matches.fixture_id', 'fixtures.fixture_id')
      .leftJoin('match_schedule_assignments', (join) =>
        join
          .onRef('match_schedule_assignments.match_id', '=', 'matches.match_id')
          .on('match_schedule_assignments.published', '=', true),
      )
      .select([
        'fixtures.stage_id as stageId',
        sql<string>`count(matches.match_id)`.as('allMatches'),
        sql<string>`sum(case when matches.status != 'not-required' then 1 else 0 end)`.as(
          'totalMatches',
        ),
        sql<string>`sum(case when matches.status in ('finalized', 'forfeited') then 1 else 0 end)`.as(
          'resolvedMatches',
        ),
        sql<string>`sum(case when matches.status not in ('finalized', 'forfeited', 'not-required') and match_schedule_assignments.match_id is null then 1 else 0 end)`.as(
          'unscheduledMatches',
        ),
        sql<string>`sum(case when matches.status not in ('finalized', 'forfeited', 'not-required') then 1 else 0 end)`.as(
          'unsettledMatches',
        ),
      ])
      .where('fixtures.stage_id', 'in', [...stageIds])
      .groupBy('fixtures.stage_id')
      .execute(),
    db
      .selectFrom('promotion_plans')
      .innerJoin('zones', 'zones.zone_id', 'promotion_plans.zone_id')
      .select([
        'promotion_plans.next_stage_id as nextStageId',
        'zones.stage_id as sourceStageId',
        'promotion_plans.confirmed_resolution as confirmedResolution',
      ])
      .where('promotion_plans.next_stage_id', 'in', [...stageIds])
      .where('zones.deleted_at', 'is', null)
      .execute(),
  ]);

  return foldStageOperationalStats(stageIds, matchRows, planRows);
}

export async function list(
  db: Kysely<Database>,
  organizationAlias: string,
  tournamentAlias: string,
  request: RequestWithSubject,
): Promise<readonly StageResponse[]> {
  const { tournament } = await resolveTournament(db, {
    organizationAlias,
    tournamentAlias,
    request,
  });

  const stages = await new CompetitionRepository(db).listStagesOfTournament(
    tournament.tournamentId,
  );
  if (stages.length === 0) return [];

  const [descriptor, statsByStage] = await Promise.all([
    new TournamentRepository(db).findDescriptor(
      tournament.disciplineRef.descriptorId,
      tournament.disciplineRef.version,
    ),
    readStageOperationalStats(
      db,
      stages.map((stage) => stage.stageId),
    ),
  ]);
  // Optional/backward-compatible: an uninstalled discipline module leaves both
  // fields absent rather than refusing a stage list that worked before.
  const availableFormats = descriptor?.availableFormats.filter((format) =>
    (SUPPORTED_FORMATS as readonly string[]).includes(format),
  );
  const formatDescriptions = descriptor?.formatDescriptions;

  return stages.map((stage) => {
    const stats = statsByStage.get(stage.stageId);
    return {
      stageId: stage.stageId,
      seasonId: stage.seasonId,
      number: stage.number,
      name: stage.name,
      format: stage.format,
      seeded: stats?.seeded ?? false,
      resolvedMatches: stats?.resolvedMatches ?? 0,
      totalMatches: stats?.totalMatches ?? 0,
      unscheduledMatches: stats?.unscheduledMatches ?? 0,
      qualificationPending: stats?.qualificationPending ?? false,
      ...(availableFormats === undefined ? {} : { availableFormats }),
      ...(formatDescriptions === undefined ? {} : { formatDescriptions }),
    };
  });
}
