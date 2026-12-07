import { createHash } from 'node:crypto';

export const DEFAULT_SITEMAP_CACHE_TTL_MS = 300_000;
export const SITEMAP_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=600';

export interface SitemapPayload {
  readonly xml: string;
  readonly lastModified?: string;
}

export interface CachedSitemap {
  readonly xml: string;
  readonly etag: string;
  readonly lastModifiedMs: number;
  readonly lastModifiedHttp: string;
  readonly expiresAt: number;
}

const cache = new Map<string, CachedSitemap>();
const inFlight = new Map<string, Promise<CachedSitemap>>();

export function getSitemapCacheTtlMs(): number {
  const raw = process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS;
  if (raw === undefined || raw === '') return DEFAULT_SITEMAP_CACHE_TTL_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_SITEMAP_CACHE_TTL_MS;
  return Math.floor(parsed);
}

export function resetSitemapCache(): void {
  cache.clear();
  inFlight.clear();
}

function truncateToWholeSeconds(ms: number): number {
  return Math.floor(ms / 1000) * 1000;
}

function resolveLastModifiedMs(lastModified: string | undefined, fallbackMs: number): number {
  if (lastModified !== undefined) {
    const parsed = Date.parse(lastModified);
    if (!Number.isNaN(parsed)) {
      return truncateToWholeSeconds(parsed);
    }
  }
  return truncateToWholeSeconds(fallbackMs);
}

export async function getCachedSitemap(
  key: string,
  loader: () => Promise<SitemapPayload>,
  options: { readonly now?: () => number; readonly ttlMs?: number } = {},
): Promise<CachedSitemap> {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? getSitemapCacheTtlMs();
  const currentMs = now();

  if (ttlMs > 0) {
    const hit = cache.get(key);
    if (hit && currentMs < hit.expiresAt) {
      return hit;
    }
  }

  const pending = inFlight.get(key);
  if (pending) {
    return pending;
  }

  const promise = (async (): Promise<CachedSitemap> => {
    const payload = await loader();
    const generatedAtMs = now();
    const etag = `"${createHash('sha256').update(payload.xml).digest('hex')}"`;
    const lastModifiedMs = resolveLastModifiedMs(payload.lastModified, generatedAtMs);
    const entry: CachedSitemap = {
      xml: payload.xml,
      etag,
      lastModifiedMs,
      lastModifiedHttp: new Date(lastModifiedMs).toUTCString(),
      expiresAt: generatedAtMs + ttlMs,
    };
    if (ttlMs > 0) {
      cache.set(key, entry);
    }
    return entry;
  })();

  inFlight.set(key, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(key);
  }
}

function stripWeakPrefix(tag: string): string {
  return tag.startsWith('W/') ? tag.slice(2) : tag;
}

/**
 * Evaluates RFC 9110 conditional GET preconditions (`If-None-Match` takes precedence over
 * `If-Modified-Since`).
 */
export function isSitemapNotModified(
  headers: Headers,
  etag: string,
  lastModifiedMs: number,
): boolean {
  const ifNoneMatch = headers.get('if-none-match');
  if (ifNoneMatch !== null) {
    const normalizedCurrent = stripWeakPrefix(etag.trim());
    return ifNoneMatch
      .split(',')
      .map((part) => part.trim())
      .some((candidate) => candidate === '*' || stripWeakPrefix(candidate) === normalizedCurrent);
  }

  const ifModifiedSince = headers.get('if-modified-since');
  if (ifModifiedSince !== null) {
    const parsed = Date.parse(ifModifiedSince);
    if (!Number.isNaN(parsed) && parsed >= lastModifiedMs) {
      return true;
    }
  }

  return false;
}
