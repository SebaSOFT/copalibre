import { spawn } from 'node:child_process';
import { createServer, request as httpRequest, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { SUPPORTED_LANGUAGES } from '@copalibre/domain';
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

  test('every rendered sitemap entry declares itself as canonical and its alternates are sitemap entries', async ({
    request,
  }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    const unescapeXml = (value: string) =>
      value
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, '&');
    const locs = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
      unescapeXml(m[1]),
    );
    const advertised = new Set(locs);

    const helpPath = /^\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?help(?:\/|$)/;
    const checked: string[] = [];

    for (const loc of locs) {
      const pathname = new URL(loc).pathname;
      if (helpPath.test(pathname)) continue;

      const response = await request.get(pathname);
      expect(response.status(), pathname).toBe(200);
      const html = await response.text();

      const canonicalTag = html.match(/<link[^>]*rel="canonical"[^>]*>/)?.[0] ?? '';
      const canonicalHref = canonicalTag.match(/href="([^"]*)"/)?.[1];
      expect(canonicalHref, `canonical on ${pathname}`).toBe(loc);

      for (const tag of html.match(/<link[^>]*rel="alternate"[^>]*>/g) ?? []) {
        const hreflang = tag.match(/hreflang="([^"]*)"/)?.[1];
        const href = tag.match(/href="([^"]*)"/)?.[1];
        // Only locale alternates; x-default repeats the primary-locale URL.
        if (hreflang === undefined || hreflang === 'x-default') continue;
        expect(advertised.has(href ?? ''), `alternate ${href} on ${pathname}`).toBe(true);
      }

      checked.push(loc);
    }

    // A sitemap that yields almost nothing must not pass silently.
    const expectedMinimum = [
      `/`,
      ...SUPPORTED_LANGUAGES.filter((locale) => locale !== 'en').map((locale) => `/${locale}`),
      `/${ORGANIZATION}`,
      `/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`,
    ];
    for (const path of expectedMinimum) {
      expect(
        checked.some((loc) => new URL(loc).pathname === path),
        `checked ${path}`,
      ).toBe(true);
    }
  });

  test('the slash form of a localized home answers 200 and declares the slash-free canonical', async ({
    request,
  }) => {
    const response = await request.get('/es/');
    expect(response.status()).toBe(200);
    expect(new URL(response.url()).pathname).toBe('/es/');
    const html = await response.text();
    const canonicalTag = html.match(/<link[^>]*rel="canonical"[^>]*>/)?.[0] ?? '';
    expect(canonicalTag.match(/href="([^"]*)"/)?.[1]).toMatch(/\/es$/);
  });

  test('robots.txt is rendered at runtime with disallow rules and sitemap URL', async ({
    request,
  }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/plain');
    expect(response.headers()['cache-control']).toContain('max-age=300');

    const body = await response.text();
    expect(body).toContain('Disallow: /control/');
    expect(body).toContain('Disallow: /tv/');
    expect(body).toContain('Sitemap: http://localhost:');
    expect(body).toContain('/sitemap.xml');
  });

  test('spoofed Host and X-Forwarded headers never leak into sitemap.xml, robots.txt, or homepage canonicals', async ({
    baseURL,
    workerPort,
  }) => {
    const targetOrigin = baseURL ?? `http://localhost:${process.env.PLAYWRIGHT_PORT ?? 4321}`;
    const forgedHeaders = {
      Host: 'spoofed.example',
      'X-Forwarded-Host': 'spoofed.example',
      'X-Forwarded-Proto': 'https',
      'x-copalibre-api-port': String(workerPort),
    };

    for (const path of ['/sitemap.xml', '/robots.txt', '/']) {
      const result = await rawHttpGet(targetOrigin, path, forgedHeaders);
      expect(result.status).toBe(200);
      expect(result.body).not.toContain('spoofed.example');
    }
  });

  test('COPALIBRE_APP_URL=https://play.copalibre.test controls sitemap.xml, robots.txt, and SSR SEO tags with zero localhost:4321 leakage', async ({
    page,
    workerPort,
  }) => {
    const runtimeOrigin = 'https://play.copalibre.test';
    const customPort = await allocateFreePort();
    const serverScript = fileURLToPath(
      new URL('../apps/web/scripts/serve-with-security-headers.mjs', import.meta.url),
    );
    const child = spawn(process.execPath, [serverScript], {
      env: {
        ...process.env,
        COPALIBRE_APP_URL: `${runtimeOrigin}/`,
        COPALIBRE_WEB_EDGE_HEADERS: '1',
        COPALIBRE_CSP_IDENTITY_ORIGIN: 'https://identity.example',
        HOST: '127.0.0.1',
        PORT: String(customPort),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    try {
      await waitForServerReady(child);

      const proxyHeaders = {
        Host: 'web-ssr:3005',
        'X-Forwarded-Host': 'spoofed-proxy.example',
        'X-Forwarded-Proto': 'http',
        'x-copalibre-api-port': String(workerPort),
      };

      const customServerOrigin = `http://127.0.0.1:${customPort}`;
      const sitemapRes = await rawHttpGet(customServerOrigin, '/sitemap.xml', proxyHeaders);
      expect(sitemapRes.status).toBe(200);
      expect(sitemapRes.body).toContain(`<loc>${runtimeOrigin}/</loc>`);
      expect(sitemapRes.body).toContain(
        `<loc>${runtimeOrigin}/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}</loc>`,
      );
      expect(sitemapRes.body).not.toContain('localhost:4321');
      expect(sitemapRes.body).not.toContain('spoofed-proxy.example');
      expect(sitemapRes.body).not.toContain('web-ssr:3005');
      const locs = [...sitemapRes.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      expect(locs.length).toBeGreaterThan(0);
      for (const loc of locs) {
        expect(loc?.startsWith(runtimeOrigin)).toBe(true);
      }

      const robotsRes = await rawHttpGet(customServerOrigin, '/robots.txt', proxyHeaders);
      expect(robotsRes.status).toBe(200);
      expect(robotsRes.headers['content-type']).toContain('text/plain');
      expect(robotsRes.body).toContain('Disallow: /control/');
      expect(robotsRes.body).toContain('Disallow: /tv/');
      expect(robotsRes.body).toContain(`Sitemap: ${runtimeOrigin}/sitemap.xml`);
      expect(robotsRes.body).not.toContain('localhost:4321');
      expect(robotsRes.body).not.toContain('spoofed-proxy.example');

      const homeRes = await rawHttpGet(customServerOrigin, '/', proxyHeaders);
      expect(homeRes.status).toBe(200);
      expect(homeRes.body).toContain(`<link rel="canonical" href="${runtimeOrigin}/">`);
      expect(homeRes.body).toContain(`<meta property="og:url" content="${runtimeOrigin}/">`);
      expect(homeRes.body).toContain(
        `<link rel="alternate" hreflang="es" href="${runtimeOrigin}/es">`,
      );
      expect(homeRes.body).not.toContain('localhost:4321');
      expect(homeRes.body).not.toContain('spoofed-proxy.example');

      await page.goto(
        `http://127.0.0.1:${customPort}/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`,
      );
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        `${runtimeOrigin}/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`,
      );
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
        'content',
        `${runtimeOrigin}/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`,
      );
      await expect(page.locator('link[rel="alternate"][hreflang="es"]')).toHaveAttribute(
        'href',
        `${runtimeOrigin}/es/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`,
      );
      const ldJsonText = await page.locator('script[type="application/ld+json"]').textContent();
      expect(JSON.parse(ldJsonText || '{}')).toMatchObject({
        '@type': 'SportsEvent',
        url: `${runtimeOrigin}/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`,
      });
    } finally {
      child.kill('SIGTERM');
      await new Promise<void>((resolve) => {
        if (child.exitCode !== null || child.signalCode !== null) {
          resolve();
          return;
        }
        child.once('exit', () => resolve());
      });
    }
  });
});

function allocateFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function waitForServerReady(child: ReturnType<typeof spawn>): Promise<void> {
  return new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for custom-origin web server: ${stderr}`));
    }, 15_000);
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.stdout?.on('data', (chunk: Buffer) => {
      if (chunk.toString().includes('[copalibre] web listening on')) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Custom-origin web server exited prematurely (${code}): ${stderr}`));
    });
  });
}

function rawHttpGet(
  origin: string,
  path: string,
  headers: Record<string, string>,
): Promise<{
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}> {
  const target = new URL(origin);
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: target.hostname,
        port: target.port ? Number(target.port) : target.protocol === 'https:' ? 443 : 80,
        path,
        method: 'GET',
        headers,
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body,
          });
        });
      },
    );
    req.once('error', reject);
    req.end();
  });
}
