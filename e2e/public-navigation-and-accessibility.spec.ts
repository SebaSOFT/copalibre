import { createServer, type Server } from 'node:http';
import type { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { resolveSemantic } from '@copalibre/design-tokens';
import { expect, test } from './fixtures.js';
import { expectNoSeriousSemanticViolations } from './support/semantic-axe.js';
import { STAGED_TABLE_LAYOUTS, stagedBracket, withStages } from './support/staged-tournament.js';

/**
 * End-to-end tests for public navigation and accessibility hardening:
 * - Internal brand navigation preserves current locale
 * - 404 page resolves locale from requested pathname and renders home link
 * - Control-panel Modal close control exposes an accessible name in accessibility tree
 */

const ORGANIZATION = 'liga-mendocina';
const TOURNAMENT_ALIAS = 'apertura-2026';

const cssColor = (hex: string): string => {
  const channels = hex.slice(1).match(/.{2}/g);
  if (!channels || channels.length !== 3) throw new Error('Expected a six-digit design token.');
  return `rgb(${channels.map((channel) => Number.parseInt(channel, 16)).join(', ')})`;
};

const organizationsList = [
  {
    organizationId: '01900000-0000-7000-8000-000000000001',
    alias: ORGANIZATION,
    name: 'Liga Mendocina',
    primaryLanguage: 'es',
    timezone: 'America/Argentina/Mendoza',
  },
];

const organizationTournaments = {
  organizationAlias: ORGANIZATION,
  organizationName: 'Liga Mendocina',
  tournaments: [
    {
      tournamentId: '01900000-0000-7000-8000-000000000010',
      alias: TOURNAMENT_ALIAS,
      name: 'Apertura 2026',
      status: 'live',
      discipline: {
        descriptorId: '01890000-0000-7000-8000-000000000001',
        version: '1.0.0',
        name: 'Football',
      },
    },
  ],
};

const overview = {
  organizationAlias: ORGANIZATION,
  organizationName: 'Liga Mendocina',
  tournamentAlias: TOURNAMENT_ALIAS,
  tournamentName: 'Apertura 2026',
  seasonName: 'Apertura 2026',
  matches: [
    {
      matchNumber: 1,
      stageNumber: 1,
      homeName: 'Talleres',
      awayName: 'San Martín',
      status: 'in-progress',
      scheduledAt: '2026-03-01T15:00:00Z',
    },
  ],
  clubs: [],
  ruleset: {},
};

let apiServer: Server;
// Set by the tournament section tests only: the overview then lists a group stage and a cup.
let stagedTournament = false;

test.beforeAll(async ({ workerPort }) => {
  apiServer = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    const [path] = (req.url ?? '').split('?');

    if (path === '/api/organizations') {
      res.end(JSON.stringify(organizationsList));
      return;
    }

    if (path === `/api/organizations/${ORGANIZATION}/public/tournaments`) {
      res.end(JSON.stringify(organizationTournaments));
      return;
    }

    if (
      path === `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/overview` ||
      path === `/api/organizations/${ORGANIZATION}/public/tournaments/${TOURNAMENT_ALIAS}/overview`
    ) {
      res.end(JSON.stringify(stagedTournament ? withStages(overview) : overview));
      return;
    }

    const bracketMatch =
      /^\/api\/organizations\/[^/]+\/tournaments\/[^/]+\/stages\/(\d+)\/bracket$/.exec(path);
    if (stagedTournament && bracketMatch) {
      res.end(JSON.stringify(stagedBracket(Number(bracketMatch[1]))));
      return;
    }

    if (
      path === `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/public/tables`
    ) {
      res.end(JSON.stringify(stagedTournament ? STAGED_TABLE_LAYOUTS : { layouts: [] }));
      return;
    }

    if (path === `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/live`) {
      res.end(
        JSON.stringify({
          organizationAlias: ORGANIZATION,
          tournamentAlias: TOURNAMENT_ALIAS,
          matches: [],
        }),
      );
      return;
    }

    if (path === `/api/organizations/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}/tables`) {
      res.end(JSON.stringify({ layouts: [] }));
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

test.describe('public tournament section tabs', () => {
  const TOURNAMENT = `/es/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`;
  const navigation = (page: Page) => page.getByRole('navigation', { name: 'Torneo' });

  test.beforeEach(() => {
    stagedTournament = true;
  });
  test.afterEach(() => {
    stagedTournament = false;
  });

  test('tournament tabs, stage switcher, active markers, and header CTAs work across stages', async ({
    page,
  }) => {
    await test.step('overview exposes Posiciones, Cuadros, TV launcher, and secondary Control CTA', async () => {
      await page.goto(TOURNAMENT);
      await expect
        .soft(page.getByRole('link', { name: 'Pantallas TV', exact: true }))
        .toBeVisible();
      await expect
        .soft(page.getByRole('link', { name: 'Panel de control' }))
        .toHaveClass(/cl-btn--secondary/);

      const standings = navigation(page).getByRole('link', { name: 'Posiciones', exact: true });
      const brackets = navigation(page).getByRole('link', { name: 'Cuadros', exact: true });
      await expect.soft(standings).toHaveAttribute('href', /\?tab=group-standings-default$/);
      await expect.soft(brackets).toHaveAttribute('href', `${TOURNAMENT}/stages/2`);

      await standings.click();
      await expect(page).toHaveURL(/\?tab=group-standings-default$/);
      await brackets.click();
      await expect(page).toHaveURL(new RegExp(`${TOURNAMENT}/stages/2$`));
      await expect.soft(brackets).toHaveAttribute('aria-current', 'page');
    });

    await test.step('live page marks En vivo', async () => {
      await page.goto(`${TOURNAMENT}/live`);
      await expect
        .soft(navigation(page).getByRole('link', { name: 'En vivo', exact: true }))
        .toHaveAttribute('aria-current', 'page');
    });

    await test.step('group stage lists switcher, links to cups, and marks Posiciones', async () => {
      await page.goto(`${TOURNAMENT}/stages/1`);
      const switcher = page.getByRole('navigation', { name: 'Fases del torneo' });
      await expect.soft(switcher.getByRole('link')).toHaveCount(2);
      await expect.soft(switcher.locator('[aria-current="page"]')).toHaveCount(1);
      await expect
        .soft(page.locator('p.cl-stage-next a'))
        .toHaveAttribute('href', `${TOURNAMENT}/stages/2`);
      await expect
        .soft(navigation(page).getByRole('link', { name: 'Posiciones', exact: true }))
        .toHaveAttribute('aria-current', 'page');
    });

    await test.step('cup stage marks Cuadros', async () => {
      await page.goto(`${TOURNAMENT}/stages/2`);
      await expect
        .soft(navigation(page).getByRole('link', { name: 'Cuadros', exact: true }))
        .toHaveAttribute('aria-current', 'page');
    });
  });
});

test.describe('Public Navigation & Accessibility Hardening', () => {
  test('Spanish home localization, flush header, semantic a11y, brand lockup, CTAs, and TV links', async ({
    page,
  }) => {
    await test.step('/es home route is localized, flush, offers language switcher, and passes semantic a11y', async () => {
      const response = await page.goto('/es');
      expect(response?.status()).toBe(200);
      await expect.soft(page.locator('html')).toHaveAttribute('lang', 'es');
      await expect.soft(page.locator('h1')).toHaveText('CopaLibre');
      await expect
        .soft(page.getByText('No existe ninguna organización en esta dirección.'))
        .toHaveCount(0);
      await expect.soft(page.locator('.cl-home-hero__badges > li')).toHaveCount(3);
      await expectNoSeriousSemanticViolations(page);

      const header = page.locator('.cl-public-header');
      expect.soft(await header.evaluate((element) => (element as HTMLElement).offsetTop)).toBe(0);
      expect.soft(await header.evaluate((element) => element.getBoundingClientRect().top)).toBe(0);

      const nav = page.locator('#cl-public-nav');
      await expect.soft(nav.locator('a[href="/es/"]')).toBeVisible();
      await expect.soft(nav.locator('a[href="/es/help/"]')).toHaveCount(0);
      await expect
        .soft(nav.getByRole('link', { name: 'Pantallas TV' }))
        .toHaveAttribute('href', '/tv?lang=es');

      const languageTrigger = page.locator('.cl-public-header__locale summary');
      await expect.soft(languageTrigger).toBeVisible();
      await expect.soft(languageTrigger).toHaveClass(/cl-chamfer--control/);
      await expect
        .soft(languageTrigger.locator('svg.cl-icon:not(.cl-public-header__caret)'))
        .toBeVisible();
      await expect.soft(languageTrigger.locator('svg.cl-public-header__caret')).toBeVisible();
      await expect.soft(languageTrigger).toContainText('ES');
      await languageTrigger.click();
      const languagePopover = page.locator('.cl-public-header__locale-list');
      await expect(languagePopover).toBeVisible();
      await expect.soft(languagePopover).toHaveClass(/cl-chamfer--control/);
      await expect.soft(languagePopover.locator('a[hreflang="fr"]')).toHaveAttribute('href', '/fr');
    });

    await test.step('organization page renders chamfered CTAs', async () => {
      await page.goto(`/${ORGANIZATION}`);
      const cta = page.locator('a.cl-btn').first();
      await expect(cta).toBeVisible();
      await expect.soft(cta).toHaveClass(/cl-chamfer--control/);
      await expect.soft(cta).toHaveCSS('text-decoration-line', 'none');
    });

    await test.step('tournament shell header renders brand lockup and English TV link', async () => {
      await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`);
      const lockup = page.locator('a.cl-logo');
      await expect(lockup).toBeVisible();
      await expect.soft(lockup.locator('img')).toBeVisible();
      await expect.soft(lockup.locator('.cl-logo__wordmark')).toHaveText('CopaLibre');
      await expect.soft(lockup).toHaveCSS('text-decoration-line', 'none');

      const english = page.locator('#cl-public-nav').getByRole('link', { name: 'TV screens' });
      await expect(english).toHaveAttribute('href', '/tv?lang=en');
      await english.click();
      await expect(page).toHaveURL(/\/tv\?lang=en/);
    });
  });

  test('mobile and desktop public navigation groups, and brand links preserve root locale', async ({
    page,
  }) => {
    await test.step('mobile groups toggle cleanly and desktop keeps one primary row', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/es/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`);

      const toggle = page.locator('[data-public-nav-toggle]');
      const globalNav = page.locator('#cl-public-nav');
      const tournamentNav = page.locator('#cl-public-tournament-nav nav');
      await expect.soft(globalNav).toHaveAttribute('aria-label', 'Principal');
      await expect.soft(tournamentNav).toHaveAttribute('aria-label', 'Torneo');
      await expect.soft(toggle).toBeVisible();
      await expect
        .soft(toggle)
        .toHaveAttribute('aria-controls', 'cl-public-nav cl-public-tournament-nav');
      await expect.soft(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect.soft(globalNav).toBeHidden();
      await expect.soft(tournamentNav).toBeHidden();

      await toggle.click();
      await expect.soft(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect.soft(globalNav).toBeVisible();
      await expect.soft(tournamentNav).toBeVisible();
      await expect.soft(page.locator('.cl-public-header__global-label')).toHaveText('Plataforma');
      await expect.soft(page.locator('.cl-public-header__context-label')).toHaveText('Torneo');
      await expect.soft(globalNav.getByRole('link', { name: 'Inicio' })).toBeVisible();
      await expect.soft(tournamentNav.getByRole('link', { name: 'Resumen' })).toBeVisible();
      expect
        .soft(await page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth))
        .toBe(true);

      await page.keyboard.press('Escape');
      await expect.soft(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect.soft(toggle).toBeFocused();
      await expect.soft(globalNav).toBeHidden();
      await expect.soft(tournamentNav).toBeHidden();

      await page.setViewportSize({ width: 1440, height: 900 });
      await expect.soft(toggle).toBeHidden();
      await expect.soft(globalNav).toBeVisible();
      await expect.soft(tournamentNav).toBeVisible();
      const geometry = await page.evaluate(() => {
        const rect = (selector: string) => {
          const element = document.querySelector(selector);
          if (!element) throw new Error(`Missing header element: ${selector}`);
          return element.getBoundingClientRect();
        };
        const row = rect('.cl-public-header__row');
        const brand = rect('.cl-public-header__brand');
        const global = rect('.cl-public-header__nav');
        const actions = rect('.cl-public-header__actions');
        const context = rect('.cl-public-header__context-band');
        return {
          rowHeight: row.height,
          primaryCenterSpread:
            Math.max(
              brand.top + brand.height / 2,
              global.top + global.height / 2,
              actions.top + actions.height / 2,
            ) -
            Math.min(
              brand.top + brand.height / 2,
              global.top + global.height / 2,
              actions.top + actions.height / 2,
            ),
          primaryBottom: row.bottom,
          contextTop: context.top,
        };
      });
      expect.soft(geometry.rowHeight).toBeLessThan(80);
      expect.soft(geometry.primaryCenterSpread).toBeLessThan(1);
      expect.soft(geometry.contextTop).toBeGreaterThanOrEqual(geometry.primaryBottom);
    });

    await test.step('/es/ tournament brand link navigates to /es/ root', async () => {
      await expect(page.locator('a.cl-logo')).toHaveAttribute('href', '/es/');
      await page.locator('a.cl-logo').click();
      await page.waitForURL('**/es/**');
      expect.soft(page.url()).toMatch(/\/es\/?$/);
    });

    await test.step('unprefixed tournament brand link navigates to / root', async () => {
      await page.goto(`/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`);
      await expect(page.locator('a.cl-logo')).toHaveAttribute('href', '/');
      await page.locator('a.cl-logo').click();
      await page.waitForURL((url) => url.pathname === '/' || url.pathname === '');
      expect.soft(new URL(page.url()).pathname).toBe('/');
    });
  });

  test('public light theme persists across reload and passes contrast; TV remains dark', async ({
    page,
  }) => {
    await test.step('public light theme follows preference, persists selection, and passes contrast', async () => {
      await page.emulateMedia({ colorScheme: 'light' });
      await page.goto('/es');
      await expect(page.locator('body')).toHaveCSS(
        'background-color',
        cssColor(resolveSemantic('surface-base', 'light')),
      );

      const themePicker = page.locator('[data-public-theme-picker]');
      await expect(themePicker).toBeVisible();
      await themePicker.locator('summary').click();
      await themePicker.getByRole('button', { name: 'Claro' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      expect(await page.evaluate(() => localStorage.getItem('cl-theme'))).toBe('light');

      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      await expect(page.locator('body')).toHaveCSS(
        'background-color',
        cssColor(resolveSemantic('surface-base', 'light')),
      );
      const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect.soft(violations).toEqual([]);
    });

    await test.step('TV layouts remain dark when device prefers light', async () => {
      await page.goto('/tv?bg=neutral');
      await expect.soft(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await expect.soft(page.locator('html')).toHaveCSS('color-scheme', 'dark');
      await expect
        .soft(page.locator('body'))
        .toHaveCSS('background-color', cssColor(resolveSemantic('surface-base')));
    });
  });

  test('404 and unknown routes resolve locale, organization not-found, and static fallback', async ({
    page,
  }) => {
    await test.step('Spanish unknown single-segment org route', async () => {
      const response = await page.goto('/es/some-missing-page');
      expect.soft(response?.status()).toBe(404);
      await expect.soft(page.locator('html')).toHaveAttribute('lang', 'es');
      await expect
        .soft(page.getByText('No existe ninguna organización en esta dirección.'))
        .toBeVisible();
      await expect.soft(page.locator('a.cl-logo')).toHaveAttribute('href', '/es/');

      const nope = await page.goto('/es/nope');
      expect.soft(nope?.status()).toBe(404);
      await expect
        .soft(page.getByRole('heading', { level: 1 }))
        .toHaveText('Organización no encontrada');
      await expect.soft(page.locator('#static-not-found')).toHaveCount(0);
    });

    await test.step('deep unknown paths and invalid prefix before tournament show page-not-found', async () => {
      for (const path of [
        '/es/a/b/c',
        '/es/a/b/c/d/e',
        `/es/nope/${ORGANIZATION}/tournaments/${TOURNAMENT_ALIAS}`,
      ]) {
        const response = await page.goto(path);
        expect.soft(response?.status()).toBe(404);
        await expect.soft(page.locator('html')).toHaveAttribute('lang', 'es');
        await expect.soft(page.locator('#static-not-found h1')).toHaveText('Página no encontrada');
        if (path.startsWith('/es/a/')) {
          await expect
            .soft(page.getByRole('link', { name: 'Volver a los torneos' }))
            .toHaveAttribute('href', '/es/');
          await expect
            .soft(page.getByRole('link', { name: 'Ver partidos en vivo' }))
            .toHaveAttribute('href', '/tv?lang=es&view=dashboard');
          await expect.soft(page.getByText('Organización no encontrada')).toHaveCount(0);
        }
      }
    });

    await test.step('unprefixed missing route and static /404 render English fallback', async () => {
      const response = await page.goto('/some-missing-page');
      expect.soft(response?.status()).toBe(404);
      await expect.soft(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect.soft(page.getByText('No organization exists at this address.')).toBeVisible();
      await expect.soft(page.locator('a.cl-logo')).toHaveAttribute('href', '/');

      await page.goto('/404');
      await expect.soft(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect.soft(page.locator('#static-not-found h1')).toHaveText('Page not found');
      await expect
        .soft(page.getByRole('link', { name: 'Return to tournaments' }))
        .toHaveAttribute('href', '/');
    });
  });
});
