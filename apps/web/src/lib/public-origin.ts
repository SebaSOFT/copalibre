export const DEFAULT_PUBLIC_ORIGIN = 'http://localhost:4321';

export interface ResolvePublicOriginOptions {
  readonly site?: URL | string;
  readonly env?: NodeJS.ProcessEnv;
}

function parseHttpOrigin(candidate: URL | string | undefined): string | undefined {
  if (candidate === undefined) return undefined;
  const raw = typeof candidate === 'string' ? candidate.trim() : candidate.toString();
  if (!raw) return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    return parsed.origin;
  } catch {
    return undefined;
  }
}

/**
 * Resolves the installation's canonical public origin exclusively from configured
 * runtime environment (`COPALIBRE_APP_URL`, then `COPALIBRE_SITE`), falling back
 * to build-time `Astro.site` and `http://localhost:4321`.
 *
 * Request `Host` and `X-Forwarded-*` headers are never consulted, preventing
 * reverse-proxy scheme downgrade across internal hops and header-spoofing cache
 * poisoning.
 */
export function resolvePublicOrigin(options: ResolvePublicOriginOptions = {}): string {
  const env = options.env ?? process.env;
  return (
    parseHttpOrigin(env.COPALIBRE_APP_URL) ??
    parseHttpOrigin(env.COPALIBRE_SITE) ??
    parseHttpOrigin(options.site) ??
    DEFAULT_PUBLIC_ORIGIN
  );
}
