import type { Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import type {
  PublicSitemapCatalogResponse,
  PublicSitemapClubResponse,
  PublicSitemapOrganizationResponse,
  PublicSitemapTournamentResponse,
} from '../dto/public-sitemap.dto.js';

const PUBLISHED_TOURNAMENT_STATUSES = ['published', 'started', 'finished', 'archived'] as const;

function toEpochMs(value: Date | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
}

function maxEpochMs(...values: readonly (Date | string | null | undefined)[]): number {
  let max = 0;
  for (const value of values) {
    const ms = toEpochMs(value);
    if (ms > max) max = ms;
  }
  return max;
}

function toIso(epochMs: number): string {
  return new Date(epochMs).toISOString();
}

export async function readSitemapCatalog(
  db: Kysely<Database>,
): Promise<PublicSitemapCatalogResponse> {
  const [orgRows, clubRows, tournamentRows] = await Promise.all([
    db
      .selectFrom('organizations')
      .select(['organization_id', 'alias', 'created_at', 'updated_at'])
      .orderBy('alias', 'asc')
      .execute(),
    db
      .selectFrom('clubs')
      .select(['organization_id', 'alias', 'created_at', 'updated_at'])
      .orderBy('alias', 'asc')
      .execute(),
    db
      .selectFrom('tournaments')
      .select([
        'tournament_id',
        'organization_id',
        'alias',
        'created_at',
        'updated_at',
        'started_at',
        'archived_at',
      ])
      .where('status', 'in', [...PUBLISHED_TOURNAMENT_STATUSES])
      .orderBy('alias', 'asc')
      .execute(),
  ]);

  const tournamentIds = tournamentRows.map((row) => row.tournament_id);
  const tournamentClubRows =
    tournamentIds.length > 0
      ? await db
          .selectFrom('entrants')
          .innerJoin('teams', 'teams.team_id', 'entrants.team_id')
          .innerJoin('clubs', 'clubs.club_id', 'teams.club_id')
          .select([
            'entrants.tournament_id as tournamentId',
            'clubs.alias as alias',
            'clubs.created_at as clubCreatedAt',
            'clubs.updated_at as clubUpdatedAt',
            'entrants.created_at as entrantCreatedAt',
          ])
          .where('entrants.tournament_id', 'in', tournamentIds)
          .orderBy('clubs.alias', 'asc')
          .execute()
      : [];

  const clubsByOrg = new Map<string, PublicSitemapClubResponse[]>();
  let globalMaxMs = 0;

  for (const row of clubRows) {
    const updatedMs = maxEpochMs(row.updated_at, row.created_at);
    if (updatedMs > globalMaxMs) globalMaxMs = updatedMs;
    const list = clubsByOrg.get(row.organization_id) ?? [];
    list.push({ alias: row.alias, updatedAt: toIso(updatedMs) });
    clubsByOrg.set(row.organization_id, list);
  }

  const clubsByTournament = new Map<string, Map<string, number>>();
  for (const row of tournamentClubRows) {
    const updatedMs = maxEpochMs(row.clubUpdatedAt, row.clubCreatedAt, row.entrantCreatedAt);
    let clubMap = clubsByTournament.get(row.tournamentId);
    if (!clubMap) {
      clubMap = new Map<string, number>();
      clubsByTournament.set(row.tournamentId, clubMap);
    }
    const existing = clubMap.get(row.alias) ?? 0;
    if (updatedMs > existing) {
      clubMap.set(row.alias, updatedMs);
    }
  }

  const tournamentsByOrg = new Map<string, PublicSitemapTournamentResponse[]>();
  for (const row of tournamentRows) {
    let tournamentUpdatedMs = maxEpochMs(
      row.updated_at,
      row.created_at,
      row.started_at,
      row.archived_at,
    );
    const clubMap = clubsByTournament.get(row.tournament_id);
    const clubs: PublicSitemapClubResponse[] = [];
    if (clubMap) {
      for (const [alias, clubMs] of clubMap.entries()) {
        if (clubMs > tournamentUpdatedMs) tournamentUpdatedMs = clubMs;
        clubs.push({ alias, updatedAt: toIso(clubMs) });
      }
    }
    if (tournamentUpdatedMs > globalMaxMs) globalMaxMs = tournamentUpdatedMs;
    const list = tournamentsByOrg.get(row.organization_id) ?? [];
    list.push({
      alias: row.alias,
      updatedAt: toIso(tournamentUpdatedMs),
      clubs,
    });
    tournamentsByOrg.set(row.organization_id, list);
  }

  const organizations: PublicSitemapOrganizationResponse[] = orgRows.map((org) => {
    const orgClubs = clubsByOrg.get(org.organization_id) ?? [];
    const orgTournaments = tournamentsByOrg.get(org.organization_id) ?? [];
    let orgUpdatedMs = maxEpochMs(org.updated_at, org.created_at);
    for (const club of orgClubs) {
      const ms = toEpochMs(club.updatedAt);
      if (ms > orgUpdatedMs) orgUpdatedMs = ms;
    }
    for (const tournament of orgTournaments) {
      const ms = toEpochMs(tournament.updatedAt);
      if (ms > orgUpdatedMs) orgUpdatedMs = ms;
    }
    if (orgUpdatedMs > globalMaxMs) globalMaxMs = orgUpdatedMs;
    return {
      organizationAlias: org.alias,
      updatedAt: toIso(orgUpdatedMs),
      clubs: orgClubs,
      tournaments: orgTournaments,
    };
  });

  return {
    ...(globalMaxMs > 0 ? { lastModified: toIso(globalMaxMs) } : {}),
    organizations,
  };
}
