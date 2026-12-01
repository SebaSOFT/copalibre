import { defineMiddleware } from 'astro:middleware';
import { resolvePathLocale } from './lib/locale.ts';
import { PublicApiUnavailableError, requestApiStorage } from './lib/public-api-client.ts';

export const onRequest = defineMiddleware(async (context, next) => {
  if (context.isPrerendered) {
    return next();
  }
  const portHeader = context.request.headers.get('x-copalibre-api-port');
  const urlHeader = context.request.headers.get('x-copalibre-api-url');
  const apiBaseUrl = urlHeader || (portHeader ? `http://127.0.0.1:${portHeader}` : undefined);

  const run = async (): Promise<Response> => {
    try {
      return await next();
    } catch (error) {
      if (error instanceof PublicApiUnavailableError && context.url.pathname !== '/503') {
        const locale = resolvePathLocale(context.url.pathname);
        const rewritten = await context.rewrite(`/503?locale=${encodeURIComponent(locale)}`);
        const headers = new Headers(rewritten.headers);
        headers.set('Cache-Control', 'no-store');
        return new Response(rewritten.body, {
          status: 503,
          statusText: 'Service Unavailable',
          headers,
        });
      }
      throw error;
    }
  };

  if (apiBaseUrl) {
    return requestApiStorage.run({ apiBaseUrl }, run);
  }
  return run();
});
