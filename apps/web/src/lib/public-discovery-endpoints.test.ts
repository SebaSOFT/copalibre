import { jest } from '@jest/globals';
import { resetSitemapCache, SITEMAP_CACHE_CONTROL } from './sitemap-cache.js';

await jest.unstable_mockModule(
  'virtual:copalibre-help-routes',
  () => ({
    HELP_SITEMAP_ROUTES: ['/help/', '/es/help/'],
  }),
  { virtual: true },
);

const {
  GET: getRobots,
  ROBOTS_CACHE_CONTROL,
  prerender: robotsPrerender,
} = await import('../pages/robots.txt.js');
const { GET: getSitemap, prerender: sitemapPrerender } = await import('../pages/sitemap.xml.js');

describe('runtime public discovery endpoints (robots.txt & sitemap.xml)', () => {
  const originalAppUrl = process.env.COPALIBRE_APP_URL;
  const originalSite = process.env.COPALIBRE_SITE;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetSitemapCache();
    delete process.env.COPALIBRE_APP_URL;
    delete process.env.COPALIBRE_SITE;
    globalThis.fetch = jest.fn(
      async () =>
        new Response(
          JSON.stringify({
            lastModified: '2026-08-05T12:00:00.000Z',
            organizations: [
              {
                organizationAlias: 'liga-mendocina',
                updatedAt: '2026-08-05T12:00:00.000Z',
                clubs: [],
                tournaments: [
                  {
                    alias: 'apertura-2026',
                    updatedAt: '2026-08-05T12:00:00.000Z',
                    clubs: [],
                  },
                ],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    ) as unknown as typeof fetch;
  });

  afterEach(() => {
    resetSitemapCache();
    globalThis.fetch = originalFetch;
    if (originalAppUrl === undefined) {
      delete process.env.COPALIBRE_APP_URL;
    } else {
      process.env.COPALIBRE_APP_URL = originalAppUrl;
    }
    if (originalSite === undefined) {
      delete process.env.COPALIBRE_SITE;
    } else {
      process.env.COPALIBRE_SITE = originalSite;
    }
  });

  it('renders robots.txt dynamically with COPALIBRE_APP_URL and Cache-Control', async () => {
    expect(robotsPrerender).toBe(false);
    process.env.COPALIBRE_APP_URL = 'https://play.copalibre.app/';

    const response = getRobots({ site: new URL('http://localhost:4321') });

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe(ROBOTS_CACHE_CONTROL);
    const body = await response.text();
    expect(body).toContain('Disallow: /control/');
    expect(body).toContain('Disallow: /tv/');
    expect(body).toContain('Sitemap: https://play.copalibre.app/sitemap.xml');
    expect(body).not.toContain('localhost:4321');
  });

  it('falls back to Astro.site for robots.txt when COPALIBRE_APP_URL is unset', async () => {
    const response = getRobots({ site: new URL('http://localhost:4321') });
    const body = await response.text();
    expect(body).toContain('Sitemap: http://localhost:4321/sitemap.xml');
  });

  it('renders sitemap.xml with COPALIBRE_APP_URL and ignores forged Host and X-Forwarded headers', async () => {
    expect(sitemapPrerender).toBe(false);
    process.env.COPALIBRE_APP_URL = 'https://play.copalibre.app/subpath';

    const request = new Request('http://internal-web-ssr:3005/sitemap.xml', {
      headers: {
        Host: 'spoofed.example',
        'X-Forwarded-Host': 'spoofed.example',
        'X-Forwarded-Proto': 'http',
      },
    });
    const response = await getSitemap({ site: new URL('http://localhost:4321'), request });

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/xml; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toBe(SITEMAP_CACHE_CONTROL);
    const etag = response.headers.get('ETag');
    expect(etag).toBeTruthy();

    const xml = await response.text();
    expect(xml).toContain('<loc>https://play.copalibre.app/</loc>');
    expect(xml).toContain('<loc>https://play.copalibre.app/help/</loc>');
    expect(xml).toContain('<loc>https://play.copalibre.app/liga-mendocina</loc>');
    expect(xml).toContain(
      '<loc>https://play.copalibre.app/liga-mendocina/tournaments/apertura-2026</loc>',
    );
    expect(xml).not.toContain('localhost:4321');
    expect(xml).not.toContain('spoofed.example');
    expect(xml).not.toContain('internal-web-ssr');

    const notModified = await getSitemap({
      site: new URL('http://localhost:4321'),
      request: new Request('http://internal-web-ssr:3005/sitemap.xml', {
        headers: { 'If-None-Match': String(etag) },
      }),
    });
    expect(notModified.status).toBe(304);
  });
});
