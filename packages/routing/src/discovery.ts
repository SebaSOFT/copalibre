import { homePath, publicPath, RouteError, type RouteInput } from './paths.js';

/**
 * What a crawler is told about.
 *
 * The sitemap is built from the *builder*, not from a list somebody maintains,
 * so a route that cannot be constructed cannot be advertised. `/control` and
 * `/tv` are not omitted by remembering to omit them — they are simply never
 * produced by `publicPath`.
 */

export interface SitemapEntry {
  readonly input: RouteInput;
  readonly lastModified?: string;
  readonly changeFrequency?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly';
}

export interface StaticSitemapEntry {
  readonly path: string;
  readonly lastModified?: string;
  readonly changeFrequency?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly';
}

const DISALLOWED_STATIC_PREFIX = /^\/(?:control|tv|events|invitations)(?:\/|$)/;

function validateStaticSitemapPath(path: string): void {
  if (!path.startsWith('/')) {
    throw new RouteError(`Static sitemap path "${path}" must start with "/"`);
  }
  if (DISALLOWED_STATIC_PREFIX.test(path)) {
    throw new RouteError(`Static sitemap path "${path}" targets a non-indexable surface`);
  }
}

function renderUrl(
  origin: string,
  path: string,
  lastModified?: string,
  changeFrequency?: SitemapEntry['changeFrequency'],
): string {
  const parts = [`<loc>${escapeXml(join(origin, path))}</loc>`];
  if (lastModified) parts.push(`<lastmod>${escapeXml(lastModified)}</lastmod>`);
  if (changeFrequency) parts.push(`<changefreq>${changeFrequency}</changefreq>`);
  return `  <url>${parts.join('')}</url>`;
}

export function buildSitemap(
  origin: string,
  entries: readonly SitemapEntry[],
  staticEntries: readonly StaticSitemapEntry[] = [],
): string {
  const root = homePath();
  const seenStatic = new Set<string>([root]);
  const staticUrls: string[] = [];

  for (const entry of staticEntries) {
    validateStaticSitemapPath(entry.path);
    if (seenStatic.has(entry.path)) continue;
    seenStatic.add(entry.path);
    staticUrls.push(renderUrl(origin, entry.path, entry.lastModified, entry.changeFrequency));
  }

  const urls = [
    renderUrl(origin, root),
    ...staticUrls,
    ...entries.map((entry) =>
      renderUrl(origin, publicPath(entry.input), entry.lastModified, entry.changeFrequency),
    ),
  ];

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * Operator and venue surfaces are disallowed by name.
 *
 * Not a security control — anything reachable is reachable — but a search
 * result that drops a spectator onto an operator console is a support ticket,
 * and a TV overlay indexed out of context is a screenshot nobody can explain.
 */
export function buildRobots(origin: string): string {
  return [
    'User-agent: *',
    'Disallow: /control/',
    'Disallow: /tv/',
    'Disallow: /events/',
    'Allow: /',
    '',
    `Sitemap: ${join(origin, '/sitemap.xml')}`,
    '',
  ].join('\n');
}

function join(origin: string, path: string): string {
  return `${origin.replace(/\/$/, '')}${path}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
