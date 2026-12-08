import { createServer, type Server } from 'node:http';
import { expect, test } from './fixtures.js';

/**
 * End-to-end tests for SEO hardening, canonical-URL locale consistency,
 * Open Graph & JSON-LD structured data, and dynamic sitemap generation.
 */

const ORGANIZATION = 'liga-mendocina';
const TOURNAMENT_ALIAS = 'apertura-2026';

const organizationsList = [
  {
    organizationId: '01900000-0000-7000-8000-000000000001',
    alias: ORGANIZATION,
    name: 'Liga Mendocina',
    primaryLanguage: 'es',
    timezone: 'America/Argentina/Mendoza',
  },
];

const organizationTournaments = {
  organizationAlias: ORGANIZATION,
  organizationName: 'Liga Mendocina',
  tournaments: [
    {
      tournamentId: '01900000-0000-7000-8000-000000000010',
      alias: TOURNAMENT_ALIAS,
      name: 'Apertura 2026',
      status: 'live',
      discipline: {
        descriptorId: '01890000-0000-7000-8000-000000000001',
        version: '1.0.0',
        name: 'Football',
      },
    },
  ],
};

const overview = {
  organizationAlias: ORGANIZATION,
  organizationName: 'Liga Mendocina',
  tournamentAlias: TOURNAMENT_ALIAS,
  tournamentName: 'Apertura 2026',
  seasonName: 'Apertura 2026',
  matches: [
    {
      matchNumber: 1,
      stageNumber: 1,
      homeName: 'Talleres',
      awayName: 'San Martín',
      status: 'in-progress',
      scheduledAt: '2026-03-01T15:00:00Z',
    },
  ],
  clubs: [],
  ruleset: {},
};

const liveDashboard = {
  organizationAlias: ORGANIZATION,
  tournamentAlias: TOURNAMENT_ALIAS,
  matches: [
    {
      matchId: '01900000-0000-7000-8000-000000000021',
      stageNumber: 1,
      matchNumber: 1,
      state: 'in-progress',
      projectionVersion: 1,
      sides: [
        {
          entrantId: '01900000-0000-7000-8000-000000000031',
          name: 'Talleres',
          abbreviation: 'TAL',
          score: 1,
        },
        {
          entrantId: '01900000-0000-7000-8000-000000000032',
          name: 'San Martín',
          abbreviation: 'SM',
          score: 0,
        },
      ],
    },
  ],
};

let apiServer: Server;
let sitemapCatalogHits = 0;

const sitemapCatalog = {
  lastModified: '2026-08-05T12:00:00.000Z',
  organizations: [
    {
      organizationAlias: ORGANIZATION,
      updatedAt: '2026-08-05T12:00:00.000Z',
      clubs: [],
      tournaments: [
        {
          alias: TOURNAMENT_ALIAS,
          updatedAt: '2026-08-05T12:00:00.000Z',
          clubs: [],
        },
      ],
    },
  ],
};

test.beforeAll(async ({ workerPort }) => {
  apiServer = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    const [path] = (req.url ?? '').split('?');

    if (path === '/api/public/sitemap-catalog') {
      sitemapCatalogHits += 1;
      res.end(JSON.stringify(sitemapCatalog));
      return;
    }

    if (path === '/api/organizations') {
      res.end(JSON.stringify(organizationsList));
      return;
    }
    if (path === `/api/organizations/${ORGANIZATION}/public/tournaments`) {
      res.end(JSON.stringify(organizationTournaments));
      return;
    }
    if (path === `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/overview`) {
      res.end(JSON.stringify(overview));
      return;
    }
    if (path === `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/live`) {
      res.end(JSON.stringify(liveDashboard));
      return;
    }
    if (path === `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/tables`) {
      res.end(JSON.stringify({ layouts: [] }));
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ message: 'not found' }));
  });

  await new Promise<void>((resolve) => apiServer.listen(workerPort, '127.0.0.1', resolve));
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => apiServer.close(() => resolve()));
});

test.describe('SEO & Public Discoverability Hardening', () => {
  test('homepage renders real organization content instead of placeholder', async ({ page }) => {
    await page.goto('/');

    // Check header and content
    await expect(page.locator('h1')).toHaveText('CopaLibre');
    await expect(page.getByText('Public surface under construction')).toHaveCount(0);
    await expect(page.locator('.cl-org-name')).toHaveText('Liga Mendocina');
    await expect(page.getByRole('link', { name: /Liga Mendocina/ })).toBeVisible();
  });

  test('tournament live page under non-primary locale carries self-referential canonical URL', async ({
    page,
  }) => {
    await page.goto(`/es/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/live`);

    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveAttribute(
      'href',
      new RegExp(`/es/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/live$`),
    );
  });

  test('sitemap.xml dynamically enumerates published organizations and tournaments with locale variants', async ({
    request,
  }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/xml');
    expect(response.headers()['cache-control']).toContain('max-age=300');
    const etag = response.headers()['etag'];
    const lastModified = response.headers()['last-modified'];
    expect(etag).toBeTruthy();
    expect(lastModified).toBeTruthy();

    const body = await response.text();
    // Site root and localized home routes
    expect(body).toContain('<loc>');
    expect(body).toContain('/es</loc>');
    // Static help docs and API reference
    expect(body).toContain('/help/</loc>');
    expect(body).toContain('/es/help/</loc>');
    expect(body).toContain('/help/api-reference/</loc>');
    // Organization canonical and Spanish locale variant with <lastmod>
    expect(body).toContain(`/${ORGANIZATION}</loc><lastmod>`);
    expect(body).toContain(`/es/${ORGANIZATION}</loc><lastmod>`);
    // Tournament canonical and Spanish locale variant with <lastmod>
    expect(body).toContain(`/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}</loc><lastmod>`);
    expect(body).toContain(`/es/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}</loc><lastmod>`);
    // Non-indexable and fine-grained subroutes remain excluded
    expect(body).not.toMatch(/<loc>https?:\/\/[^/<]+\/control(?:\/|<)/);
    expect(body).not.toMatch(/<loc>https?:\/\/[^/<]+\/tv(?:\/|<)/);
    expect(body).not.toContain('/stages/');
    expect(body).not.toContain('/matches</loc>');

    // Conditional 304 Not Modified via If-None-Match
    const notModifiedEtag = await request.get('/sitemap.xml', {
      headers: { 'If-None-Match': String(etag) },
    });
    expect(notModifiedEtag.status()).toBe(304);
    expect(await notModifiedEtag.text()).toBe('');

    // Conditional 304 Not Modified via If-Modified-Since
    const notModifiedDate = await request.get('/sitemap.xml', {
      headers: { 'If-Modified-Since': String(lastModified) },
    });
    expect(notModifiedDate.status()).toBe(304);
    expect(await notModifiedDate.text()).toBe('');

    // Repeated requests within the 5-minute TTL are served from web-ssr cache without re-querying API
    expect(sitemapCatalogHits).toBe(1);

    // /help/api-reference/ is indexable (no conflicting noindex meta tag)
    const apiRef = await request.get('/help/api-reference/');
    expect(apiRef.status()).toBe(200);
    expect(await apiRef.text()).not.toContain('name="robots" content="noindex"');
  });

  test('tournament overview page carries Open Graph, Twitter cards, hreflang, and JSON-LD SportsEvent', async ({
    page,
  }) => {
    await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`);

    // OG & Twitter Meta
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      /Apertura 2026/,
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      new RegExp(`/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}$`),
    );
    await expect(page.locator('meta[name="twitter:card"]')).toBeDefined();

    // Hreflang alternates
    await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
      'href',
      new RegExp(`/es/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}$`),
    );
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute(
      'href',
      new RegExp(`/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}$`),
    );

    // JSON-LD Structured Data
    const ldJsonScript = page.locator('script[type="application/ld+json"]');
    await expect(ldJsonScript).toHaveCount(1);
    const ldJsonText = await ldJsonScript.textContent();
    const ldJson = JSON.parse(ldJsonText || '{}');
    expect(ldJson).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'SportsEvent',
      name: expect.stringContaining('Apertura 2026'),
      url: expect.stringContaining(`/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`),
    });
  });
});
