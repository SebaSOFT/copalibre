import { buildSitemap } from '@copalibre/routing';
import { HELP_SITEMAP_ROUTES } from 'virtual:copalibre-help-routes';
import { getApiBaseUrl } from '../lib/public-api-client.js';
import { resolvePublicOrigin } from '../lib/public-origin.js';
import { buildStaticSitemapEntries, fetchPublicSitemapCatalog } from '../lib/public-routes.js';
import {
  getCachedSitemap,
  isSitemapNotModified,
  SITEMAP_CACHE_CONTROL,
} from '../lib/sitemap-cache.js';

export const prerender = false;

/**
 * Built from the URL builder and build-time help manifest, so a route it cannot
 * construct cannot be advertised — `/control` and `/tv` are absent by
 * construction rather than by somebody remembering to exclude them.
 */
export async function GET({ site, request }: { site?: URL; request: Request }): Promise<Response> {
  const origin = resolvePublicOrigin({ site });
  const cacheKey = `${origin}|${getApiBaseUrl()}`;

  const cached = await getCachedSitemap(cacheKey, async () => {
    const catalog = await fetchPublicSitemapCatalog();
    const staticEntries = buildStaticSitemapEntries(HELP_SITEMAP_ROUTES);
    return {
      xml: buildSitemap(origin, catalog.entries, staticEntries),
      ...(catalog.lastModified ? { lastModified: catalog.lastModified } : {}),
    };
  });

  const commonHeaders: Record<string, string> = {
    'Cache-Control': SITEMAP_CACHE_CONTROL,
    ETag: cached.etag,
    'Last-Modified': cached.lastModifiedHttp,
  };

  if (isSitemapNotModified(request.headers, cached.etag, cached.lastModifiedMs)) {
    return new Response(null, { status: 304, headers: commonHeaders });
  }

  return new Response(cached.xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      ...commonHeaders,
    },
  });
}
