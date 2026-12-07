import type { Kysely } from 'kysely';
import type { Migration } from 'kysely/migration';
import type { Database } from '../schema.js';

function latestTimestamp(...values: readonly (Date | string | null | undefined)[]): Date {
  let latestMs = 0;
  for (const value of values) {
    if (value === null || value === undefined) continue;
    const ms = value instanceof Date ? value.getTime() : Date.parse(value);
    if (!Number.isNaN(ms) && ms > latestMs) {
      latestMs = ms;
    }
  }
  return latestMs > 0 ? new Date(latestMs) : new Date();
}

/**
 * Adds catalog-level `updated_at` timestamps to `organizations`, `tournaments`, and `clubs`
 * so `GET /api/public/sitemap-catalog` can emit accurate `<lastmod>` and `Last-Modified`
 * validators without scanning live match tables. Backfilled from each row's existing timestamps
 * in portable code so PostgreSQL and SQLite behave identically.
 */
export const sitemapCatalogUpdatedAt: Migration = {
  async up(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('organizations').addColumn('updated_at', 'timestamptz').execute();
    await db.schema.alterTable('tournaments').addColumn('updated_at', 'timestamptz').execute();
    await db.schema.alterTable('clubs').addColumn('updated_at', 'timestamptz').execute();

    const typedDb = db as unknown as Kysely<Database>;

    const orgs = await typedDb
      .selectFrom('organizations')
      .select(['organization_id', 'created_at'])
      .execute();
    for (const org of orgs) {
      await typedDb
        .updateTable('organizations')
        .set({ updated_at: latestTimestamp(org.created_at) })
        .where('organization_id', '=', org.organization_id)
        .execute();
    }

    const clubs = await typedDb.selectFrom('clubs').select(['club_id', 'created_at']).execute();
    for (const club of clubs) {
      await typedDb
        .updateTable('clubs')
        .set({ updated_at: latestTimestamp(club.created_at) })
        .where('club_id', '=', club.club_id)
        .execute();
    }

    const tournaments = await typedDb
      .selectFrom('tournaments')
      .select(['tournament_id', 'created_at', 'started_at', 'archived_at'])
      .execute();
    for (const tournament of tournaments) {
      await typedDb
        .updateTable('tournaments')
        .set({
          updated_at: latestTimestamp(
            tournament.created_at,
            tournament.started_at,
            tournament.archived_at,
          ),
        })
        .where('tournament_id', '=', tournament.tournament_id)
        .execute();
    }
  },

  async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.alterTable('clubs').dropColumn('updated_at').execute();
    await db.schema.alterTable('tournaments').dropColumn('updated_at').execute();
    await db.schema.alterTable('organizations').dropColumn('updated_at').execute();
  },
};
