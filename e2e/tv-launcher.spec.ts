import { createServer, type Server } from 'node:http';
import { expect, test } from './support/tv-ready.js';

/**
 * The TV display launcher: its labels follow the language select with no reload, stages carry their
 * names, matches are grouped and identified, the overlay may pin a match of its own, and the form
 * wears the broadcast typography rather than the browser's default serif.
 */

const ORGANIZATION = 'liga-mendocina';
const TOURNAMENT = 'apertura-2026';
const BASE = `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT}`;
const LAUNCHER = `/tv?organization=${ORGANIZATION}&tournament=${TOURNAMENT}`;

const row = (
  venue: string | undefined,
  stageNumber: number,
  ordinal: number,
  round: number,
  zone: string,
  group: string | undefined,
  home: string,
  away: string,
) => ({
  matchId: `m-${stageNumber}-${ordinal}`,
  stageNumber,
  matchNumber: ordinal,
  round,
  status: 'final',
  homeName: home,
  awayName: away,
  zoneName: zone,
  ...(group === undefined ? {} : { groupName: group }),
  ...(venue === undefined ? {} : { venueName: venue }),
});

const matchesView = {
  matches: [
    row('Cancha 1', 1, 1, 1, 'Grupos', 'Grupo A', 'Talleres', 'Andes'),
    row('Cancha 2', 1, 2, 1, 'Grupos', 'Grupo B', 'Boca', 'River'),
    row('Cancha 1', 1, 3, 2, 'Grupos', 'Grupo A', 'Talleres', 'Boca'),
    row(undefined, 2, 1, 1, 'Copa Oro', undefined, 'Andes', 'River'),
  ],
};

let server: Server;
test.beforeAll(async ({ workerPort }) => {
  server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    const [path] = (req.url ?? '').split('?');
    if (path === '/api/organizations') {
      res.end(
        JSON.stringify([
          { organizationId: 'o1', alias: ORGANIZATION, name: 'Liga Mendocina' },
          { organizationId: 'o2', alias: 'liga-sur', name: 'Liga Sur', primaryLanguage: 'es' },
        ]),
      );
    } else if (path === `/api/organizations/${ORGANIZATION}/public/tournaments`) {
      res.end(
        JSON.stringify({
          organizationAlias: ORGANIZATION,
          organizationName: 'Liga Mendocina',
          clubs: [],
          tournaments: [
            {
              alias: TOURNAMENT,
              name: 'Apertura 2026',
              status: 'in-progress',
              discipline: { descriptorId: 'football' },
            },
          ],
        }),
      );
    } else if (path === `${BASE}/overview`) {
      res.end(
        JSON.stringify({
          organizationAlias: ORGANIZATION,
          organizationName: 'Liga Mendocina',
          tournamentAlias: TOURNAMENT,
          tournamentName: 'Apertura 2026',
          seasonName: '2026',
          matches: [],
          clubs: [],
          ruleset: {},
        }),
      );
    } else if (path === `${BASE}/matches-view`) {
      res.end(JSON.stringify(matchesView));
    } else if (path === `${BASE}/completion`) {
      res.end(
        JSON.stringify({
          stages: [
            { stageNumber: 1, stageName: 'Fase de grupos' },
            { stageNumber: 2, stageName: 'Copas' },
          ],
        }),
      );
    } else {
      res.statusCode = 404;
      res.end('{}');
    }
  });
  await new Promise<void>((resolve) => server.listen(workerPort, '127.0.0.1', resolve));
});
test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('language switching, organization default language, broadcast typography, and desktop/phone viewports', async ({
  page,
}) => {
  await test.step('choosing a language rewrites labels without reloading and keeps other choices', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${LAUNCHER}&mode=overlay-lower&bg=court`);
    await expect(page.getByRole('heading', { name: 'TV display launcher' })).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as { __kept: boolean }).__kept = true;
    });

    await page.locator('[data-launcher-language]').selectOption('es');

    await expect(page.getByRole('heading', { name: 'Lanzador de pantalla TV' })).toBeVisible();
    await expect
      .soft(page.locator('label').filter({ hasText: 'Organización' }).first())
      .toBeVisible();
    await expect.soft(page.getByRole('link', { name: /Lanzar pantalla TV/ })).toBeVisible();
    expect
      .soft(await page.evaluate(() => (window as unknown as { __kept?: boolean }).__kept))
      .toBe(true);
    await expect.soft(page.locator('[data-launcher-view]')).toHaveValue('overlay-lower');
    await expect.soft(page.locator('[data-launcher-background]')).toHaveValue('court');
    await expect
      .soft(page.getByRole('link', { name: /Lanzar pantalla TV/ }))
      .toHaveAttribute('href', /lang=es/);
    expect.soft(new URL(page.url()).searchParams.get('lang')).toBe('es');

    await page.setViewportSize({ width: 390, height: 844 });
    await expect.soft(page.getByRole('link', { name: /Lanzar pantalla TV/ })).toBeVisible();
  });

  await test.step('starts on organization primary language and respects lang override', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/tv?organization=liga-sur');
    await expect.soft(page.locator('[data-launcher-language]')).toHaveValue('es');

    await page.goto('/tv?organization=liga-sur&lang=de');
    await expect.soft(page.locator('[data-launcher-language]')).toHaveValue('de');
  });

  await test.step('launcher wears broadcast typography instead of browser default serif', async () => {
    await page.goto(LAUNCHER);
    const faces = await page.evaluate(() => {
      const face = (selector: string): string =>
        getComputedStyle(document.querySelector(selector) as Element).fontFamily;
      return { heading: face('h1'), select: face('select'), launch: face('[data-launcher-link]') };
    });
    for (const family of Object.values(faces)) {
      expect.soft(family.toLowerCase()).not.toMatch(/^"?(times|serif)/);
      expect.soft(family.length).toBeGreaterThan(0);
    }
    expect.soft(faces.heading).not.toBe(faces.select);
  });
});

test('stages, grouped matches, views, overlay modes, and court/match exclusivity', async ({
  page,
}) => {
  await test.step('stages show names and matches group by zone and group in Spanish', async () => {
    await page.goto(`${LAUNCHER}&view=match&lang=es`);
    await expect(page.locator('[data-launcher-stage]').locator('option')).toHaveText([
      '1 · Fase de grupos',
      '2 · Copas',
    ]);
    await expect(page.locator('[data-launcher-stage]')).toHaveValue('2');
    const match = page.locator('[data-launcher-match]');
    await expect(match.locator('optgroup')).toHaveCount(1);
    await expect(match.locator('option[value]:not([value=""])')).toHaveText([
      'Copa Oro · Ronda 1 · Andes — River · Finalizado · #1',
    ]);

    await page.locator('[data-launcher-stage]').selectOption('1');
    await expect(match.locator('optgroup')).toHaveCount(2);
    await expect(match.locator('optgroup').first()).toHaveAttribute('label', 'Grupos · Grupo A');
    await expect(match.locator('option[value]:not([value=""])')).toHaveText([
      'Grupo A · Ronda 1 · Talleres — Andes · Cancha 1 · Finalizado · #1',
      'Grupo A · Ronda 2 · Talleres — Boca · Cancha 1 · Finalizado · #3',
      'Grupo B · Ronda 1 · Boca — River · Cancha 2 · Finalizado · #2',
    ]);
  });

  await test.step('views, transparent overlay defaults, neutral preservation, and match/standings URLs', async () => {
    await page.goto(LAUNCHER);
    await expect.soft(page.locator('[data-launcher-view] option')).toHaveCount(10);
    await expect.soft(page.locator('[data-launcher-background]')).toHaveValue('discipline');

    await page.locator('[data-launcher-view]').selectOption('overlay-lower');
    await expect.soft(page.locator('[data-view-description]')).toContainText('Bottom band');
    await expect.soft(page.locator('[data-launcher-background]')).toHaveValue('transparent');
    await expect
      .soft(page.getByRole('link', { name: /Launch TV display/ }))
      .toHaveAttribute('href', /bg=transparent/);

    await page.locator('[data-launcher-background]').selectOption('neutral');
    await page.locator('[data-launcher-view]').selectOption('kiosk');
    await expect.soft(page.locator('[data-launcher-background]')).toHaveValue('neutral');

    const launch = page.getByRole('link', { name: /Launch TV display/ });
    await page.locator('[data-launcher-view]').selectOption('matches');
    await expect.soft(launch).toHaveAttribute('href', /view=matches/);
    await expect.soft(page.locator('[data-match-fields]')).toBeHidden();
    await page.locator('[data-launcher-view]').selectOption('standings');
    await expect.soft(launch).toHaveAttribute('href', /view=standings/);
  });

  await test.step('overlay asks for match or court and keeps them mutually exclusive', async () => {
    await page.goto(LAUNCHER);
    await expect(page.locator('[data-match-fields]')).toBeHidden();

    await page.locator('[data-launcher-view]').selectOption('overlay-scorebug');
    await expect(page.locator('[data-match-fields]')).toBeVisible();
    await expect(page.locator('[data-court-field]')).toBeVisible();
    await expect(page.locator('[data-nothing-to-show]')).toBeVisible();
    const launch = page.getByRole('link', { name: /Launch TV display/ });
    await expect.soft(launch).not.toHaveAttribute('href', /court=/);
    await expect.soft(launch).not.toHaveAttribute('href', /stages/);

    await page.locator('[data-launcher-court]').selectOption('Cancha 1');
    await expect(launch).toHaveAttribute('href', /mode=overlay-scorebug&court=Cancha\+1/);
    await expect(page.locator('[data-nothing-to-show]')).toBeHidden();

    await page.locator('[data-launcher-court]').selectOption('Cancha 2');
    await expect(launch).toHaveAttribute('href', /court=Cancha\+2/);

    await page.locator('[data-launcher-stage]').selectOption('1');
    await page.locator('[data-launcher-match]').selectOption('2');
    await expect(page.locator('[data-launcher-court]')).toHaveValue('');
    await expect(launch).toHaveAttribute('href', /stages\/1\/matches\/2\?.*mode=overlay-scorebug/);
    await expect(launch).not.toHaveAttribute('href', /court=/);

    await page.locator('[data-launcher-court]').selectOption('Cancha 1');
    await expect(page.locator('[data-launcher-match]')).toHaveValue('');
    await expect(launch).toHaveAttribute('href', /court=Cancha\+1/);
  });

  await test.step('unknown court parameter is cleared and overlay follows no court', async () => {
    await page.goto(
      `${LAUNCHER}&view=overlay-lower&court=${encodeURIComponent('Cancha 9')}&lang=en`,
    );
    await expect.soft(page.locator('[data-launcher-court]')).toHaveValue('');
    await expect
      .soft(page.getByRole('link', { name: /Launch TV display/ }))
      .not.toHaveAttribute('href', /court=/);
    await expect.soft(page.locator('[data-nothing-to-show]')).toBeVisible();
  });
});

test('pinned match address, clipboard copy, preview, and invalid stage clearing', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  await test.step('final link copies to clipboard, announces, and matches preview iframe', async () => {
    await page.goto(`${LAUNCHER}&mode=overlay-lower&lang=en`);
    const field = page.locator('[data-launcher-url]');
    await expect(field).toHaveText(
      /\/tv\/liga-mendocina\/tournaments\/apertura-2026\?.*mode=overlay-lower/,
    );
    const preview = page.locator('[data-launcher-preview]');
    expect.soft(await preview.getAttribute('src')).toBe(await field.textContent());

    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect.soft(page.getByText('Link copied')).toBeVisible();
    expect
      .soft(await page.evaluate(() => navigator.clipboard.readText()))
      .toBe(await field.textContent());
  });

  await test.step('invalid stage pins no match, disables copy, and clears preview', async () => {
    await page.goto(`${LAUNCHER}&view=match&stage=9&match=1&lang=en`);
    await expect.soft(page.locator('[data-launcher-stage]')).toHaveValue('2');
    await expect.soft(page.locator('[data-launcher-match]')).toHaveValue('');
    const launch = page.getByRole('link', { name: /Launch TV display/ });
    await expect.soft(launch).toHaveAttribute('aria-disabled', 'true');
    await expect.soft(page.locator('[data-launcher-url]')).toHaveText('');
    await expect.soft(page.locator('[data-launcher-copy]')).toBeDisabled();
    expect.soft(await page.locator('[data-launcher-preview]').getAttribute('src')).toBeNull();
  });

  await test.step('picking a match in pinned view populates launch href, address, copy, and preview', async () => {
    await page.goto(`${LAUNCHER}&view=match&lang=en`);
    await expect(page.locator('[data-launcher-copy]')).toBeDisabled();
    await page.locator('[data-launcher-stage]').selectOption('1');
    await page.locator('[data-launcher-match]').selectOption('3');
    await expect(page.locator('[data-launcher-url]')).toContainText('/stages/1/matches/3');
    await expect(page.locator('[data-launcher-copy]')).toBeEnabled();
    await expect(page.locator('[data-launcher-preview]')).toHaveAttribute(
      'src',
      /\/stages\/1\/matches\/3/,
    );
    await expect(page.getByRole('link', { name: /Launch TV display/ })).toHaveAttribute(
      'href',
      new RegExp(`/tv/${ORGANIZATION}/tournaments/${TOURNAMENT}/stages/1/matches/3\\?`),
    );
  });
});

test('saved presets restore language, view, background, and keep pinned match across overlay modes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });

  await test.step('dashboard preset restores as kiosk with court background and Spanish labels', async () => {
    await page.goto('/tv');
    await page.evaluate(() => {
      window.localStorage.setItem(
        'copalibre.tv.launcher_preset',
        JSON.stringify({
          organization: 'liga-mendocina',
          tournament: 'apertura-2026',
          view: 'dashboard',
          background: 'court',
          language: 'es',
        }),
      );
    });
    await page.goto('/tv');
    await expect(page.getByRole('heading', { name: 'Lanzador de pantalla TV' })).toBeVisible();
    await expect.soft(page.locator('[data-launcher-language]')).toHaveValue('es');
    await expect.soft(page.locator('[data-launcher-view]')).toHaveValue('kiosk');
    await expect.soft(page.locator('[data-launcher-background]')).toHaveValue('court');
    await expect.soft(page.locator('html')).toHaveAttribute('data-tv-background', 'court');
  });

  await test.step('overlay preset keeps pinned match when switching to another overlay mode', async () => {
    await page.evaluate(() => {
      window.localStorage.setItem(
        'copalibre.tv.launcher_preset',
        JSON.stringify({
          organization: 'liga-mendocina',
          tournament: 'apertura-2026',
          view: 'overlay-scorebug',
          background: 'transparent',
          language: 'en',
          stage: 1,
          match: 2,
        }),
      );
    });
    await page.goto('/tv');
    await expect(page.locator('[data-launcher-view]')).toHaveValue('overlay-scorebug');
    await expect(page.locator('[data-launcher-match]')).toHaveValue('2');

    await page.locator('[data-launcher-view]').selectOption('overlay-full');
    await expect.soft(page.locator('[data-launcher-match]')).toHaveValue('2');
    await expect
      .soft(page.getByRole('link', { name: /Launch TV display/ }))
      .toHaveAttribute('href', /stages\/1\/matches\/2\?.*mode=overlay-full/);
  });
});
