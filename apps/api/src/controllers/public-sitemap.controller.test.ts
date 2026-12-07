import { describe, expect, it } from 'vitest';
import type { Database } from '@copalibre/persistence';
import type { Kysely } from 'kysely';
import { PublicSitemapController } from './public-sitemap.controller.js';

function createMockDb(data: {
  organizations: readonly Record<string, unknown>[];
  clubs: readonly Record<string, unknown>[];
  tournaments: readonly Record<string, unknown>[];
  entrants?: readonly Record<string, unknown>[];
}): Kysely<Database> {
  return {
    selectFrom(table: string) {
      const chain = {
        innerJoin() {
          return chain;
        },
        select() {
          return chain;
        },
        where() {
          return chain;
        },
        orderBy() {
          return chain;
        },
        async execute() {
          if (table === 'organizations') return data.organizations;
          if (table === 'clubs') return data.clubs;
          if (table === 'tournaments') return data.tournaments;
          if (table === 'entrants') return data.entrants ?? [];
          return [];
        },
      };
      return chain;
    },
  } as unknown as Kysely<Database>;
}

describe('PublicSitemapController', () => {
  it('aggregates organizations, clubs, published tournaments, and max updatedAt timestamps', async () => {
    const db = createMockDb({
      organizations: [
        {
          organization_id: 'org-1',
          alias: 'liga-mendocina',
          created_at: new Date('2026-08-01T10:00:00.000Z'),
          updated_at: new Date('2026-08-01T12:00:00.000Z'),
        },
        {
          organization_id: 'org-2',
          alias: 'liga-vacia',
          created_at: '2026-08-01T08:00:00.000Z',
          updated_at: null,
        },
      ],
      clubs: [
        {
          organization_id: 'org-1',
          alias: 'club-hispano',
          created_at: new Date('2026-08-02T10:00:00.000Z'),
          updated_at: new Date('2026-08-02T12:00:00.000Z'),
        },
      ],
      tournaments: [
        {
          tournament_id: 't-1',
          organization_id: 'org-1',
          alias: 'apertura-2026',
          created_at: new Date('2026-08-03T10:00:00.000Z'),
          updated_at: new Date('2026-08-03T12:00:00.000Z'),
          started_at: null,
          archived_at: null,
        },
      ],
      entrants: [
        {
          tournamentId: 't-1',
          alias: 'club-hispano',
          clubCreatedAt: new Date('2026-08-02T10:00:00.000Z'),
          clubUpdatedAt: new Date('2026-08-02T12:00:00.000Z'),
          entrantCreatedAt: new Date('2026-08-04T15:00:00.000Z'),
        },
        {
          tournamentId: 't-1',
          alias: 'club-hispano',
          clubCreatedAt: new Date('2026-08-02T10:00:00.000Z'),
          clubUpdatedAt: new Date('2026-08-02T12:00:00.000Z'),
          entrantCreatedAt: new Date('2026-08-04T12:00:00.000Z'),
        },
      ],
    });

    const controller = new PublicSitemapController(db);
    const result = await controller.getCatalog();

    expect(result.lastModified).toBe('2026-08-04T15:00:00.000Z');
    expect(result.organizations).toHaveLength(2);
    expect(result.organizations[0]).toEqual({
      organizationAlias: 'liga-mendocina',
      updatedAt: '2026-08-04T15:00:00.000Z',
      clubs: [{ alias: 'club-hispano', updatedAt: '2026-08-02T12:00:00.000Z' }],
      tournaments: [
        {
          alias: 'apertura-2026',
          updatedAt: '2026-08-04T15:00:00.000Z',
          clubs: [{ alias: 'club-hispano', updatedAt: '2026-08-04T15:00:00.000Z' }],
        },
      ],
    });
    expect(result.organizations[1]).toEqual({
      organizationAlias: 'liga-vacia',
      updatedAt: '2026-08-01T08:00:00.000Z',
      clubs: [],
      tournaments: [],
    });
  });

  it('returns an empty catalog with no lastModified when no organizations exist', async () => {
    const db = createMockDb({ organizations: [], clubs: [], tournaments: [] });
    const controller = new PublicSitemapController(db);
    const result = await controller.getCatalog();

    expect(result).toEqual({ organizations: [] });
  });
});
