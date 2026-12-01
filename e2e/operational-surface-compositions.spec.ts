import { createServer, type Server } from 'node:http';
import { expect, test } from './fixtures.js';

/**
 * End-to-end coverage for the operational surface compositions.
 *
 * Every case here is one a unit test cannot settle, because the thing being
 * checked is the browser's own behaviour: a menu that has to push the page down
 * rather than cover it, links that must leave the tab order when hidden, a
 * clipboard that refuses, a marquee under a reduced-motion preference, and a
 * page that must stay usable with its scripts disabled entirely.
 */

const ORGANIZATION = 'liga-mendocina';
const TOURNAMENT = 'apertura-2026';
const BASE = `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT}`;

const overview = {
  organizationAlias: ORGANIZATION,
  organizationName: 'Liga Mendocina',
  tournamentAlias: TOURNAMENT,
  tournamentName: 'Apertura 2026',
  status: 'live',
  matches: [
    {
      matchNumber: 1,
      stageNumber: 1,
      homeName: 'Talleres',
      awayName: 'Independiente',
      homeScore: 3,
      awayScore: 1,
      status: 'live',
      scheduledAt: '2026-03-01T20:30:00Z',
    },
    {
      matchNumber: 2,
      stageNumber: 1,
      homeName: 'Gimnasia',
      awayName: 'Maipú',
      homeScore: 2,
      awayScore: 0,
      status: 'finalized',
      scheduledAt: '2026-02-28T18:00:00Z',
    },
  ],
  clubs: [],
  ruleset: {},
};

/** Two entrants level on points, separated by the head-to-head column. */
const standings = {
  layoutCode: 'group-standings-default',
  target: 'group-phase',
  label: { en: 'Group standings', es: 'Tabla de posiciones' },
  projectionVersion: 7,
  defaultSort: [
    { columnCode: 'points', direction: 'desc' },
    { columnCode: 'head-to-head', direction: 'desc' },
    { columnCode: 'difference', direction: 'desc' },
  ],
  columns: [
    { code: 'entrant', header: { en: 'Team' }, shortHeader: { en: 'Team' }, format: 'text' },
    { code: 'points', header: { en: 'Points' }, shortHeader: { en: 'Pts' }, format: 'number' },
    {
      code: 'head-to-head',
      header: { en: 'Head to head' },
      shortHeader: { en: 'H2H' },
      format: 'number',
    },
    {
      code: 'difference',
      header: { en: 'Difference' },
      shortHeader: { en: 'Dif' },
      format: 'number',
    },
  ],
  rows: [
    {
      actorId: 'entrant-1',
      entrantName: 'Talleres',
      rank: 1,
      sharedRank: false,
      tieBroken: true,
      cells: {
        entrant: { formatted: 'Talleres', raw: 'Talleres' },
        points: { formatted: '6', raw: 6 },
        'head-to-head': { formatted: '3', raw: 3 },
        difference: { formatted: '3', raw: 3 },
      },
    },
    {
      actorId: 'entrant-2',
      entrantName: 'Gimnasia',
      rank: 2,
      sharedRank: false,
      tieBroken: true,
      cells: {
        entrant: { formatted: 'Gimnasia', raw: 'Gimnasia' },
        points: { formatted: '6', raw: 6 },
        'head-to-head': { formatted: '0', raw: 0 },
        difference: { formatted: '2', raw: 2 },
      },
    },
  ],
};

/** Four decided crosses feeding two semi-finals that still name their sources. */
const bracket = {
  format: 'single-elimination',
  matches: [
    {
      matchId: 'SE-1',
      bracket: 'winner',
      round: 1,
      position: 1,
      status: 'final',
      slots: [
        { kind: 'entrant', name: 'Talleres', score: 2 },
        { kind: 'entrant', name: 'Maipú', score: 0 },
      ],
    },
    {
      matchId: 'SE-2',
      bracket: 'winner',
      round: 1,
      position: 2,
      status: 'final',
      slots: [
        { kind: 'entrant', name: 'Gimnasia', score: 1 },
        { kind: 'entrant', name: 'Independiente', score: 3 },
      ],
    },
    {
      matchId: 'SE-3',
      bracket: 'winner',
      round: 2,
      position: 3,
      status: 'scheduled',
      slots: [
        { kind: 'winner-of', matchId: 'SE-1' },
        { kind: 'winner-of', matchId: 'SE-2' },
      ],
    },
  ],
};

let apiServer: Server;

test.beforeAll(async ({ workerPort }) => {
  apiServer = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    const [path] = (req.url ?? '').split('?');

    if (
      path === `${BASE}/overview` ||
      path === `/api/organizations/${ORGANIZATION}/public/tournaments/${TOURNAMENT}/overview`
    ) {
      res.end(JSON.stringify(overview));
      return;
    }
    if (path === `${BASE}/public/tables`) {
      res.end(
        JSON.stringify({
          layouts: [
            {
              code: 'group-standings-default',
              target: 'group-phase',
              label: { en: 'Group standings' },
              entityGranularity: 'team',
            },
          ],
        }),
      );
      return;
    }
    // The stage page asks for the same layout scoped to its own stage.
    if (
      path === `${BASE}/public/tables/group-standings-default` ||
      path === `${BASE}/stages/1/public/tables/group-standings-default`
    ) {
      res.end(JSON.stringify(standings));
      return;
    }
    if (path === `${BASE}/stages/1/bracket`) {
      res.end(JSON.stringify({ format: bracket.format, zones: [{ matches: bracket.matches }] }));
      return;
    }
    if (path === `${BASE}/live`) {
      res.end(
        JSON.stringify({
          organizationAlias: ORGANIZATION,
          tournamentAlias: TOURNAMENT,
          matches: [],
        }),
      );
      return;
    }

    res.statusCode = 404;
    res.end(JSON.stringify({ message: 'not found' }));
  });

  await new Promise<void>((resolve) => apiServer.listen(workerPort, '127.0.0.1', resolve));
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => apiServer.close(() => resolve()));
});

test.describe('Public header, expanding in page flow', () => {
  test.use({ viewport: { width: 375, height: 720 } });

  test('header menu expands in flow, hides closed links, returns focus on Escape, keeps CTA, collapses at 768px, and switches locale', async ({
    page,
  }) => {
    await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT}`);
    const toggle = page.locator('[data-public-nav-toggle]');
    await expect(toggle).toBeVisible();

    await test.step('closed menu keeps its links out of the tab order', async () => {
      await expect.soft(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect.soft(page.locator('#cl-public-nav')).toBeHidden();
      expect.soft(await page.locator('#cl-public-nav a:visible').count()).toBe(0);
    });

    await test.step('opening the menu pushes the ticker down and keeps the CTA visible', async () => {
      const ticker = page.locator('[data-ticker]');
      const before = await ticker.boundingBox();

      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');

      const after = await ticker.boundingBox();
      expect.soft(after?.y ?? 0).toBeGreaterThan(before?.y ?? 0);
      const navBox = await page.locator('#cl-public-nav').boundingBox();
      expect
        .soft((navBox?.y ?? 0) + (navBox?.height ?? 0))
        .toBeLessThanOrEqual((after?.y ?? 0) + 1);

      const cta = page.locator('.cl-public-header__cta');
      await expect.soft(cta).toBeVisible();
      await expect.soft(page.locator('.cl-public-header__cta:visible')).toHaveCount(1);
    });

    await test.step('Escape closes the menu and returns focus to the toggle', async () => {
      await expect(page.locator('#cl-public-nav')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect.soft(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect.soft(toggle).toBeFocused();
    });

    await test.step('the inclusive 768px breakpoint starts with the menu collapsed', async () => {
      await page.setViewportSize({ width: 768, height: 900 });
      await expect.soft(toggle).toBeVisible();
      await expect.soft(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect.soft(page.locator('#cl-public-nav')).toBeHidden();
    });

    await test.step('the locale control moves the page to Spanish', async () => {
      await page.setViewportSize({ width: 375, height: 720 });
      await page.locator('.cl-public-header__locale > summary').click();
      const spanish = page.locator('.cl-public-header__locale-list a[hreflang="es"]');
      await expect(spanish).toBeVisible();
      await spanish.click();

      await expect(page).toHaveURL(new RegExp(`/es/${ORGANIZATION}/tournaments/${TOURNAMENT}`));
      await expect.soft(page.locator('html')).toHaveAttribute('lang', 'es');
    });
  });
});

test.describe('The public page without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 375, height: 720 } });

  test('navigation is expanded and the ticker renders without inactive controls', async ({
    page,
  }) => {
    await test.step('/es/ navigation is expanded without a toggle', async () => {
      await page.goto('/es/');
      const nav = page.locator('#cl-public-nav');
      await expect.soft(nav).toBeVisible();
      await expect.soft(page.locator('[data-public-nav-toggle]')).toBeHidden();
      await expect.soft(nav.locator('a[href="/es/"]')).toBeVisible();
      await expect.soft(nav.locator('a[href="/es/help/"]')).toHaveCount(0);
    });

    await test.step('tournament ticker reads cleanly with pause button hidden', async () => {
      await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT}`);
      const ticker = page.locator('[data-ticker]');
      await expect.soft(ticker).toBeVisible();
      await expect.soft(ticker.getByText('Talleres').first()).toBeVisible();
      await expect.soft(page.locator('[data-ticker-pause]')).toBeHidden();
    });
  });
});

test.describe('The ticker in a browser', () => {
  test('pause is keyboard-operable and reduced motion leaves a static list', async ({ page }) => {
    await test.step('keyboard pause stops the ticker and toggles icons', async () => {
      await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT}`);
      const pause = page.locator('[data-ticker-pause]');
      await expect(pause).toBeVisible();
      await expect.soft(pause).toHaveAttribute('aria-pressed', 'false');
      await expect.soft(pause.locator('.cl-ticker__pause-icon')).toBeVisible();
      await expect.soft(pause.locator('.cl-ticker__resume-icon')).toBeHidden();

      await pause.focus();
      await page.keyboard.press('Enter');
      await expect.soft(pause).toHaveAttribute('aria-pressed', 'true');
      await expect.soft(pause.locator('.cl-ticker__pause-icon')).toBeHidden();
      await expect.soft(pause.locator('.cl-ticker__resume-icon')).toBeVisible();

      const track = page.locator('[data-ticker-track]');
      const first = await track.evaluate((element) => getComputedStyle(element).transform);
      await page.waitForTimeout(400);
      const second = await track.evaluate((element) => getComputedStyle(element).transform);
      expect.soft(second).toBe(first);
    });

    await test.step('reduced motion renders a static wrapped list at declared rail height', async () => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT}`);

      const track = page.locator('[data-ticker-track]');
      await expect.soft(track).toHaveCSS('flex-wrap', 'wrap');

      const before = await track.evaluate((element) => getComputedStyle(element).transform);
      await page.waitForTimeout(500);
      const after = await track.evaluate((element) => getComputedStyle(element).transform);
      expect.soft(after).toBe(before);

      const rail = page.locator('[data-ticker]');
      await expect.soft(rail).toHaveCSS('height', '44px');
      await expect.soft(page.locator('[data-ticker-pause]')).toBeHidden();
    });
  });
});

test('standings, bracket links, legend, token faces, and representative widths hold in a browser', async ({
  page,
}) => {
  await test.step('tied leaders preserve the comparator order on tournament overview', async () => {
    await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT}`);
    const standingsSection = page.locator('.cl-standings-section');
    await expect(standingsSection).toBeVisible();
    await expect.soft(standingsSection.getByText('Talleres').first()).toBeVisible();
    await expect.soft(standingsSection.getByText('Gimnasia').first()).toBeVisible();
    const rows = standingsSection.locator('tbody tr');
    expect.soft(await rows.first().textContent()).toContain('Talleres');
  });

  await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT}/stages/1`);
  const stage = page.locator('.cl-bracket-stage');
  await expect(stage).toBeVisible();

  await test.step('bracket nodes link to match reports and outcome legend names outcomes', async () => {
    const links = stage.locator('a[href*="/matches/"]');
    expect.soft(await links.count()).toBeGreaterThan(0);
    for (const href of await links.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('href') ?? ''),
    )) {
      expect.soft(href).toContain(`/${ORGANIZATION}/tournaments/${TOURNAMENT}`);
    }

    const legend = page.locator('.cl-outcome-legend');
    await expect.soft(legend).toBeVisible();
    await expect.soft(legend.getByText('Advancing')).toBeVisible();
    await expect.soft(legend.getByText('Eliminated')).toBeVisible();
  });

  await test.step('rendered token faces and accent match the token contract', async () => {
    const resolved = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      const label = document.querySelector('.cl-bracket-stage__round-label');
      return {
        display: root.getPropertyValue('--cl-font-display').trim(),
        body: root.getPropertyValue('--cl-font-body').trim(),
        mono: root.getPropertyValue('--cl-font-mono').trim(),
        primary: root.getPropertyValue('--cl-primary').trim(),
        roundLabelFace: label ? getComputedStyle(label).fontFamily : '',
      };
    });
    expect.soft(resolved.display).not.toBe('');
    expect.soft(resolved.body).not.toBe('');
    expect.soft(resolved.primary).not.toBe('');
    expect
      .soft(resolved.roundLabelFace)
      .toContain(resolved.mono.split(',')[0]?.replace(/['"]/g, '') ?? '');
  });

  await test.step('bracket scrolls internally at 1024px and switches to outline at 374px', async () => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect
      .soft(page.locator('.cl-bracket-stage__scroll--full'))
      .toHaveCSS('overflow-x', 'auto');
    expect
      .soft(
        await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        ),
      )
      .toBe(false);

    await page.setViewportSize({ width: 374, height: 720 });
    await expect.soft(page.locator('.cl-bracket-stage__outline')).toBeVisible();
    await expect.soft(page.locator('.cl-bracket-stage__scroll').first()).toBeHidden();
    await expect.soft(page.locator('.cl-bracket-stage__scroll').last()).toBeHidden();
    await expect
      .soft(page.locator('.cl-bracket-stage__outline'))
      .toContainText('Winner of Round 1, match 1');
  });

  await test.step('representative widths and 200% zoom keep the page inside the viewport', async () => {
    for (const [width, height] of [
      [375, 900],
      [768, 900],
      [1024, 900],
      [1440, 900],
      [640, 720],
    ] as const) {
      await page.setViewportSize({ width, height });
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      );
      expect.soft(overflows, `overflow at ${width}px`).toBe(false);
    }
  });
});

test.describe('Eight languages at the narrow floor', () => {
  // The workbench's declared zoom floor. German and Russian are the cases that
  // actually break at it, and they only break in their own catalogue — which is
  // why this sweeps every language rather than checking the one the reviewer
  // happens to be working in.
  const NARROW = { width: 188, height: 720 };

  test('all eight locales stay inside 188px and keep named controls', async ({ page }) => {
    await page.setViewportSize(NARROW);
    for (const locale of ['en', 'es', 'de', 'fr', 'it', 'pt', 'ru', 'zh']) {
      await test.step(locale, async () => {
        const prefix = locale === 'en' ? '' : `/${locale}`;
        await page.goto(`${prefix}/${ORGANIZATION}/tournaments/${TOURNAMENT}/stages/1`);

        const overflows = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        );
        expect.soft(overflows, `${locale} overflow`).toBe(false);

        const toggle = page.locator('[data-public-nav-toggle]');
        await expect.soft(toggle).toBeVisible();
        expect.soft((await toggle.getAttribute('aria-label'))?.trim()).not.toBe('');
        await expect.soft(page.locator('.cl-bracket-stage__outline')).toBeVisible();
      });
    }
  });
});
