import { createServer, type Server } from 'node:http';
import { expect, test } from './fixtures.js';

/**
 * Public SSR outage handling: when the backend API is unreachable (connection
 * refused) or responds with 5xx, public tournament routes return HTTP 503 with
 * Cache-Control: no-store and a localized unavailability screen rather than 404.
 * True 404 responses from the API still render HTTP 404.
 */

test('unreachable API returns HTTP 503 with localized unavailability state rather than 404', async ({
  page,
}) => {
  // workerPort has no server listening, so SSR fetches fail with ECONNREFUSED.
  const response = await page.goto('/es/liga-outage/tournaments/apertura-2026');
  expect(response?.status()).toBe(503);
  expect(response?.headers()['cache-control']).toBe('no-store');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Servicio temporalmente no disponible' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute(
    'href',
    '/es/',
  );
});

test('API 503 returns HTTP 503 while API 404 still renders HTTP 404', async ({
  page,
  workerPort,
}) => {
  let mode: '503' | '404' = '503';
  const server: Server = createServer((_req, res) => {
    res.setHeader('content-type', 'application/json');
    res.statusCode = mode === '503' ? 503 : 404;
    res.end(JSON.stringify({ message: mode }));
  });
  await new Promise<void>((resolve) => server.listen(workerPort, '127.0.0.1', resolve));

  try {
    const outage = await page.goto('/liga-outage/tournaments/apertura-2026/clubs');
    expect(outage?.status()).toBe(503);
    expect(outage?.headers()['cache-control']).toBe('no-store');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Service temporarily unavailable' }),
    ).toBeVisible();

    mode = '404';
    const missing = await page.goto('/liga-outage/tournaments/apertura-2026/clubs');
    expect(missing?.status()).toBe(404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
