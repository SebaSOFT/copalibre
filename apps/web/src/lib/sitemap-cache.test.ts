import { afterEach, describe, expect, it, jest } from '@jest/globals';
import {
  DEFAULT_SITEMAP_CACHE_TTL_MS,
  getCachedSitemap,
  getSitemapCacheTtlMs,
  isSitemapNotModified,
  resetSitemapCache,
} from './sitemap-cache.js';

describe('sitemap-cache', () => {
  const originalTtlEnv = process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS;

  afterEach(() => {
    resetSitemapCache();
    if (originalTtlEnv === undefined) {
      delete process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS;
    } else {
      process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS = originalTtlEnv;
    }
  });

  it('parses COPALIBRE_SITEMAP_CACHE_TTL_MS and falls back to default when invalid', () => {
    delete process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS;
    expect(getSitemapCacheTtlMs()).toBe(DEFAULT_SITEMAP_CACHE_TTL_MS);

    process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS = '60000';
    expect(getSitemapCacheTtlMs()).toBe(60_000);

    process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS = '0';
    expect(getSitemapCacheTtlMs()).toBe(0);

    process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS = '-10';
    expect(getSitemapCacheTtlMs()).toBe(DEFAULT_SITEMAP_CACHE_TTL_MS);

    process.env.COPALIBRE_SITEMAP_CACHE_TTL_MS = 'not-a-number';
    expect(getSitemapCacheTtlMs()).toBe(DEFAULT_SITEMAP_CACHE_TTL_MS);
  });

  it('reuses cached XML within TTL and reloads after expiry', async () => {
    let clock = 1_700_000_000_500;
    const loader = jest
      .fn<() => Promise<{ xml: string; lastModified?: string }>>()
      .mockResolvedValueOnce({
        xml: '<urlset>v1</urlset>',
        lastModified: '2026-08-01T12:00:00.999Z',
      })
      .mockResolvedValueOnce({
        xml: '<urlset>v2</urlset>',
        lastModified: '2026-08-02T12:00:00.000Z',
      });

    const first = await getCachedSitemap('k1', loader, { now: () => clock, ttlMs: 300_000 });
    expect(first.xml).toBe('<urlset>v1</urlset>');
    expect(first.lastModifiedMs).toBe(Date.parse('2026-08-01T12:00:00.000Z'));

    clock += 100_000;
    const second = await getCachedSitemap('k1', loader, { now: () => clock, ttlMs: 300_000 });
    expect(second).toBe(first);
    expect(loader).toHaveBeenCalledTimes(1);

    clock += 200_001;
    const third = await getCachedSitemap('k1', loader, { now: () => clock, ttlMs: 300_000 });
    expect(third.xml).toBe('<urlset>v2</urlset>');
    expect(third.etag).not.toBe(first.etag);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('coalesces concurrent misses and never caches rejected loads', async () => {
    let resolveLoad!: (value: { xml: string }) => void;
    const loader = jest.fn(
      () =>
        new Promise<{ xml: string }>((resolve) => {
          resolveLoad = resolve;
        }),
    );

    const p1 = getCachedSitemap('burst', loader, { ttlMs: 300_000 });
    const p2 = getCachedSitemap('burst', loader, { ttlMs: 300_000 });
    expect(loader).toHaveBeenCalledTimes(1);
    resolveLoad({ xml: '<urlset>shared</urlset>' });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.etag).toBe(r2.etag);

    const failing = jest.fn(async () => {
      throw new Error('api down');
    });
    await expect(getCachedSitemap('err', failing, { ttlMs: 300_000 })).rejects.toThrow('api down');

    const recovering = jest.fn(async () => ({ xml: '<urlset>ok</urlset>' }));
    const recovered = await getCachedSitemap('err', recovering, { ttlMs: 0 });
    expect(recovered.xml).toBe('<urlset>ok</urlset>');
  });

  it('evaluates If-None-Match with precedence over If-Modified-Since per RFC 9110', () => {
    const etag = '"abc123"';
    const lastModifiedMs = Date.parse('2026-08-01T12:00:00.000Z');
    const lastModifiedHttp = new Date(lastModifiedMs).toUTCString();

    expect(isSitemapNotModified(new Headers(), etag, lastModifiedMs)).toBe(false);
    expect(
      isSitemapNotModified(new Headers({ 'if-none-match': '"abc123"' }), etag, lastModifiedMs),
    ).toBe(true);
    expect(
      isSitemapNotModified(
        new Headers({ 'if-none-match': '"other", W/"abc123"' }),
        etag,
        lastModifiedMs,
      ),
    ).toBe(true);
    expect(isSitemapNotModified(new Headers({ 'if-none-match': '*' }), etag, lastModifiedMs)).toBe(
      true,
    );
    // Mismatching If-None-Match must NOT fall through to If-Modified-Since
    expect(
      isSitemapNotModified(
        new Headers({ 'if-none-match': '"stale"', 'if-modified-since': lastModifiedHttp }),
        etag,
        lastModifiedMs,
      ),
    ).toBe(false);
    expect(
      isSitemapNotModified(
        new Headers({ 'if-modified-since': lastModifiedHttp }),
        etag,
        lastModifiedMs,
      ),
    ).toBe(true);
    expect(
      isSitemapNotModified(
        new Headers({ 'if-modified-since': 'Fri, 31 Jul 2026 12:00:00 GMT' }),
        etag,
        lastModifiedMs,
      ),
    ).toBe(false);
    expect(
      isSitemapNotModified(
        new Headers({ 'if-modified-since': 'not-a-date' }),
        etag,
        lastModifiedMs,
      ),
    ).toBe(false);
  });
});
