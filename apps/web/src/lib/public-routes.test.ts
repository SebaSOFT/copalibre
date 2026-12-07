import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { buildSitemap } from '@copalibre/routing';
import {
  buildSitemapEntries,
  buildStaticSitemapEntries,
  fetchPublicSitemapCatalog,
  fetchPublicSitemapRoutes,
  mapWithConcurrency,
  NON_PRIMARY_LOCALES,
} from './public-routes.js';

const ORIGIN = 'https://copalibre.test';

describe('buildSitemapEntries club routes', () => {
  it('lists the organization club page of every aliased club, in every locale', () => {
    const entries = buildSitemapEntries([
      {
        organizationAlias: 'liga-mendocina',
        clubAliases: ['club-hispano'],
        tournaments: [],
      },
    ]);
    const xml = buildSitemap(ORIGIN, entries);

    expect(xml).toContain('<loc>https://copalibre.test/liga-mendocina/clubs/club-hispano</loc>');
    for (const locale of NON_PRIMARY_LOCALES) {
      expect(xml).toContain(
        `<loc>https://copalibre.test/${locale}/liga-mendocina/clubs/club-hispano</loc>`,
      );
    }
  });

  it('lists the club index and every aliased club page with each locale variant', () => {
    const entries = buildSitemapEntries([
      {
        organizationAlias: 'liga-mendocina',
        tournaments: [
          { alias: 'apertura-2026', clubAliases: ['andes-talleres', 'casa-de-italia'] },
        ],
      },
    ]);
    const xml = buildSitemap(ORIGIN, entries);

    expect(xml).toContain(
      '<loc>https://copalibre.test/liga-mendocina/tournaments/apertura-2026/clubs</loc>',
    );
    expect(xml).toContain(
      '<loc>https://copalibre.test/liga-mendocina/tournaments/apertura-2026/clubs/andes-talleres</loc>',
    );
    expect(xml).toContain(
      '<loc>https://copalibre.test/liga-mendocina/tournaments/apertura-2026/clubs/casa-de-italia</loc>',
    );
    for (const locale of NON_PRIMARY_LOCALES) {
      expect(xml).toContain(
        `<loc>https://copalibre.test/${locale}/liga-mendocina/tournaments/apertura-2026/clubs/andes-talleres</loc>`,
      );
      expect(xml).toContain(
        `<loc>https://copalibre.test/${locale}/liga-mendocina/tournaments/apertura-2026/clubs</loc>`,
      );
    }
  });

  it('advertises no club routes for a tournament without aliased clubs', () => {
    const entries = buildSitemapEntries([
      { organizationAlias: 'liga-mendocina', tournaments: [{ alias: 'apertura-2026' }] },
    ]);
    const xml = buildSitemap(ORIGIN, entries);

    expect(xml).toContain(
      '<loc>https://copalibre.test/liga-mendocina/tournaments/apertura-2026</loc>',
    );
    expect(xml).not.toContain('/clubs');
  });
  it('propagates catalog updatedAt into <lastmod> tags for orgs, clubs, and tournaments', () => {
    const entries = buildSitemapEntries([
      {
        organizationAlias: 'liga-mendocina',
        updatedAt: '2026-08-01T10:00:00.000Z',
        clubs: [{ alias: 'club-hispano', updatedAt: '2026-08-02T10:00:00.000Z' }],
        tournaments: [
          {
            alias: 'apertura-2026',
            updatedAt: '2026-08-03T10:00:00.000Z',
            clubs: [{ alias: 'club-hispano', updatedAt: '2026-08-04T10:00:00.000Z' }],
          },
        ],
      },
    ]);
    const xml = buildSitemap(ORIGIN, entries);

    expect(xml).toContain(
      '<loc>https://copalibre.test/liga-mendocina</loc><lastmod>2026-08-01T10:00:00.000Z</lastmod><changefreq>daily</changefreq>',
    );
    expect(xml).toContain(
      '<loc>https://copalibre.test/liga-mendocina/clubs/club-hispano</loc><lastmod>2026-08-02T10:00:00.000Z</lastmod><changefreq>daily</changefreq>',
    );
    expect(xml).toContain(
      '<loc>https://copalibre.test/liga-mendocina/tournaments/apertura-2026</loc><lastmod>2026-08-03T10:00:00.000Z</lastmod><changefreq>hourly</changefreq>',
    );
    expect(xml).toContain(
      '<loc>https://copalibre.test/liga-mendocina/tournaments/apertura-2026/clubs/club-hispano</loc><lastmod>2026-08-04T10:00:00.000Z</lastmod><changefreq>daily</changefreq>',
    );
  });
});

describe('buildStaticSitemapEntries', () => {
  it('emits all localized home routes plus provided help routes', () => {
    const entries = buildStaticSitemapEntries(['/help/', '/es/help/', '/help/api-reference/']);
    const xml = buildSitemap(ORIGIN, [], entries);

    expect(xml).toContain('<loc>https://copalibre.test/</loc>');
    for (const locale of NON_PRIMARY_LOCALES) {
      expect(xml).toContain(`<loc>https://copalibre.test/${locale}</loc>`);
    }
    expect(xml).toContain('<loc>https://copalibre.test/help/</loc>');
    expect(xml).toContain('<loc>https://copalibre.test/es/help/</loc>');
    expect(xml).toContain('<loc>https://copalibre.test/help/api-reference/</loc>');
  });
});

describe('fetchPublicSitemapCatalog', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('fetches the aggregated catalog endpoint and filters invalid club aliases', async () => {
    global.fetch = jest.fn(
      async () =>
        new Response(
          JSON.stringify({
            lastModified: '2026-08-05T12:00:00.000Z',
            organizations: [
              {
                organizationAlias: 'liga-mendocina',
                updatedAt: '2026-08-05T12:00:00.000Z',
                clubs: [
                  { alias: 'club-hispano', updatedAt: '2026-08-04T12:00:00.000Z' },
                  { alias: 'INVALID ALIAS', updatedAt: '2026-08-04T12:00:00.000Z' },
                ],
                tournaments: [
                  {
                    alias: 'apertura-2026',
                    updatedAt: '2026-08-05T12:00:00.000Z',
                    clubs: [{ alias: 'club-hispano', updatedAt: '2026-08-05T12:00:00.000Z' }],
                  },
                ],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    ) as unknown as typeof fetch;

    const result = await fetchPublicSitemapCatalog();
    expect(result.lastModified).toBe('2026-08-05T12:00:00.000Z');
    const xml = buildSitemap(ORIGIN, result.entries);
    expect(xml).toContain('/liga-mendocina/clubs/club-hispano');
    expect(xml).not.toContain('INVALID');
    expect(global.fetch).toHaveBeenCalledTimes(1);

    const routesOnly = await fetchPublicSitemapRoutes();
    expect(routesOnly.length).toBe(result.entries.length);
  });

  it('returns empty entries when the catalog endpoint responds 404', async () => {
    global.fetch = jest.fn(
      async () => new Response(null, { status: 404 }),
    ) as unknown as typeof fetch;
    const result = await fetchPublicSitemapCatalog();
    expect(result).toEqual({ entries: [] });
  });
});

describe('mapWithConcurrency', () => {
  it('keeps the input order and never has more calls in flight than the limit', async () => {
    let inFlight = 0;
    let peak = 0;
    const results = await mapWithConcurrency([1, 2, 3, 4, 5, 6, 7], 3, async (value) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 5));
      inFlight -= 1;
      return value * 10;
    });

    expect(results).toEqual([10, 20, 30, 40, 50, 60, 70]);
    expect(peak).toBeLessThanOrEqual(3);
    expect(peak).toBeGreaterThan(1);
  });

  it('returns nothing for an empty list and runs one call at a time at limit one', async () => {
    expect(await mapWithConcurrency([], 4, async () => 1)).toEqual([]);

    let inFlight = 0;
    let peak = 0;
    await mapWithConcurrency(['a', 'b', 'c'], 1, async () => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await Promise.resolve();
      inFlight -= 1;
    });
    expect(peak).toBe(1);
  });
});
