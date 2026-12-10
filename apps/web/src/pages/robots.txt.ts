import { buildRobots } from '@copalibre/routing';
import { resolvePublicOrigin } from '../lib/public-origin.js';

export const prerender = false;

export const ROBOTS_CACHE_CONTROL = 'public, max-age=300';

/** Generated from the routing package at runtime so Sitemap matches COPALIBRE_APP_URL. */
export function GET({ site }: { site?: URL }): Response {
  const origin = resolvePublicOrigin({ site });
  return new Response(buildRobots(origin), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': ROBOTS_CACHE_CONTROL,
    },
  });
}
