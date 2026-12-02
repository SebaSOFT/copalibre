import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './csp-guard.js';
import { loginCallbackUrl, seedLoginTransaction, TOKEN_ENDPOINT } from './support/control-login.js';
import { expectNoBrokenWords, expectTablesFitTheirFrame } from './support/table-assertions.js';
import { expectNoVisibleIdentifiers } from './support/visible-identifiers.js';

/**
 * Organization dashboard layout: summary-tile grid, page gutters, scope rail,
 * and mobile scrolling.
 */

const ORG_ALIAS = 'liga-mendocina';
const DESKTOP = { width: 1440, height: 900 } as const;
const MOBILE = { width: 375, height: 667 } as const;

/** Enough tournaments and activity that the mobile page is taller than its viewport. */
const TOURNAMENT_COUNT = 6;
const AUDIT_RECORD_COUNT = 10;

async function setupMockApi(page: Page): Promise<void> {
  await page.addInitScript(
    ({ tokenEndpoint, orgAlias, tournamentCount, auditRecordCount }) => {
      const tournaments = Array.from({ length: tournamentCount }, (_, index) => ({
        tournamentId: `t-${index + 1}`,
        organizationId: 'org-1',
        alias: `torneo-${index + 1}`,
        name: `Torneo Apertura ${index + 1}`,
        status: 'started',
      }));
      const auditRecords = Array.from({ length: auditRecordCount }, (_, index) => ({
        auditId: `audit-${index + 1}`,
        entityType: 'match',
        entityId: `match-${index + 1}`,
        action: 'match.finalized',
        actor: `user:referee-${index + 1}`,
        authorizationContext: 'copalibre.control',
        occurredAt: new Date(Date.now() - (index + 1) * 60_000).toISOString(),
        outcome: 'applied',
        organizationId: 'org-1',
      }));

      window.fetch = async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';

        if (url === tokenEndpoint) {
          return Response.json({ access_token: 'e2e-access-token', expires_in: 3600 });
        }
        if (url === '/api/organizations?mine=true' && method === 'GET') {
          return Response.json([
            {
              organizationId: 'org-1',
              organizationAlias: orgAlias,
              organizationName: 'Liga Mendocina',
              role: 'admin',
            },
          ]);
        }
        if (url === `/api/organizations/${orgAlias}/tournaments` && method === 'GET') {
          return Response.json(tournaments);
        }
        const tournamentSettingsPrefix = `/api/organizations/${orgAlias}/tournaments/`;
        if (
          method === 'GET' &&
          url.startsWith(tournamentSettingsPrefix) &&
          url.endsWith('/settings')
        ) {
          const alias = url.slice(tournamentSettingsPrefix.length, -'/settings'.length);
          const tournament = tournaments.find((one) => one.alias === alias);
          return Response.json({ name: tournament?.name ?? alias });
        }
        if (url.includes(`/api/organizations/${orgAlias}/audit-trail`) && method === 'GET') {
          return Response.json({
            records: auditRecords,
            total: auditRecords.length,
            limit: 10,
            offset: 0,
          });
        }
        if (url.startsWith(`/api/organizations/${orgAlias}/schedule?`) && method === 'GET') {
          // One published match per tournament kicking off right now: today in whatever zone the
          // page counts days in.
          const startsAt = Date.now();
          return Response.json({
            assignments: tournaments.map((tournament) => ({
              matchId: `match-${tournament.tournamentId}`,
              status: 'scheduled',
              tournamentId: tournament.tournamentId,
              stageId: 'stage-1',
              round: 1,
              entrantIds: [],
              slotId: `slot-${tournament.tournamentId}`,
              venueId: 'venue-1',
              startsAt,
              estimatedEnd: startsAt + 3_600_000,
              published: true,
            })),
          });
        }
        if (url.includes('/exports/') || url.endsWith('/export')) {
          (window as unknown as { __exports?: string[] }).__exports ??= [];
          (window as unknown as { __exports: string[] }).__exports.push(url);
          return new Response('alias,name\nclub,Club\n');
        }
        if (url.includes('/registrations') || url.includes('/display-tokens')) {
          return Response.json([]);
        }
        if (url === '/api/disciplines' && method === 'GET') {
          return Response.json([
            {
              descriptorId: 'football.default',
              version: '1.0.0',
              name: 'Futbol',
              supportedFormats: ['round-robin'],
            },
          ]);
        }
        if (url === `/api/organizations/${orgAlias}/tournaments/custom-script-vocabulary`) {
          return Response.json({ hooks: [], entries: [] });
        }
        if (url === `/events/control/${orgAlias}`) {
          return new Response('', { status: 403 });
        }
        return Response.json([]);
      };
    },
    {
      tokenEndpoint: TOKEN_ENDPOINT,
      orgAlias: ORG_ALIAS,
      tournamentCount: TOURNAMENT_COUNT,
      auditRecordCount: AUDIT_RECORD_COUNT,
    },
  );
}

async function openDashboard(page: Page, language: 'es' | 'de' = 'es'): Promise<void> {
  await page.addInitScript((value) => localStorage.setItem('copalibre.language', value), language);
  await setupMockApi(page);
  const target = `/control/${ORG_ALIAS}`;
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);
  await expect(page.getByTestId('activeTournaments')).toBeVisible();
  await expectNoVisibleIdentifiers(page, [
    ORG_ALIAS,
    ...Array.from({ length: TOURNAMENT_COUNT }, (_, index) => `torneo-${index + 1}`),
  ]);
  // `TYPOGRAPHY` loads Barlow/Barlow Condensed from Google Fonts with
  // `display=swap` (packages/design-tokens/src/primitives.ts): text renders
  // in the fallback stack first, then reflows once the real font swaps in.
  // Several tests in this file measure flex-wrap boundaries (row counts at a
  // specific viewport width), which is exactly what that reflow can tip over —
  // waiting here, once, keeps every layout assertion below from racing it.
  await page.evaluate(() => document.fonts.ready);
}

test('summary tiles sit in a row on desktop, stack on mobile, and keep a page gutter @visible-identifier-lint', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await openDashboard(page);

  const tiles = page.locator('.cl-stat-tile');
  // Active tournaments, pending registrations, and the matches kicking off today.
  await expect(tiles).toHaveCount(3);
  await expect(page.getByTestId('matchesToday')).toHaveText(String(TOURNAMENT_COUNT));

  const desktopBoxes = await tiles.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect()).map(({ x, y }) => ({ x, y })),
  );
  // One row: every tile shares a top edge and each starts to the right of the last.
  expect(new Set(desktopBoxes.map((box) => box.y)).size).toBe(1);
  expect(desktopBoxes.map((box) => box.x)).toEqual(
    [...desktopBoxes.map((box) => box.x)].sort((a, b) => a - b),
  );
  expect(new Set(desktopBoxes.map((box) => box.x)).size).toBe(3);

  const desktopGutter = await page.evaluate(() => {
    const main = document.querySelector('main');
    const tile = document.querySelector('.cl-stat-tile');
    if (!main || !tile) return 0;
    return tile.getBoundingClientRect().left - main.getBoundingClientRect().left;
  });
  expect(desktopGutter).toBeGreaterThan(0);

  await page.setViewportSize(MOBILE);
  const mobileBoxes = await tiles.evaluateAll((elements) =>
    elements.map((element) => element.getBoundingClientRect()).map(({ x, y }) => ({ x, y })),
  );
  // One column: every tile shares a left edge and each sits below the last.
  expect(new Set(mobileBoxes.map((box) => box.x)).size).toBe(1);
  expect(new Set(mobileBoxes.map((box) => box.y)).size).toBe(3);

  const mobileGutter = await page.evaluate(() => {
    const main = document.querySelector('main');
    const tile = document.querySelector('.cl-stat-tile');
    if (!main || !tile) return 0;
    return tile.getBoundingClientRect().left - main.getBoundingClientRect().left;
  });
  expect(mobileGutter).toBeGreaterThan(0);
});

test('dashboard layout, scroll, rail stacking, filter bar, and section cards in es', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await openDashboard(page, 'es');

  await test.step('desktop overflow, heading casing, and axe scan', async () => {
    await expect
      .soft(page.getByRole('heading', { level: 1 }))
      .toHaveCSS('text-transform', 'uppercase');
    const scrollWidth = await page.evaluate(() =>
      Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    );
    expect.soft(scrollWidth).toBeLessThanOrEqual(DESKTOP.width);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect
      .soft(
        violations.map(({ id, impact, nodes }) => ({
          id,
          impact,
          targets: nodes.map(({ target }) => target),
        })),
      )
      .toEqual([]);
  });

  await test.step('active dashboard filter reads as a cyan well', async () => {
    const activeFilter = page.locator('.cl-filter-bar__option[aria-pressed="true"]');
    const primaryAction = page.locator('.cl-control__nav .cl-btn--primary').first();
    await expect(activeFilter).toHaveCount(1);
    await expect.soft(activeFilter).toHaveClass(/cl-btn--secondary/);
    const [filterColors, actionColors] = await Promise.all([
      activeFilter.evaluate((element) => {
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, color: style.color };
      }),
      primaryAction.evaluate((element) => {
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, color: style.color };
      }),
    ]);
    expect.soft(filterColors.background).not.toBe(actionColors.background);
    expect.soft(filterColors.color).not.toBe(actionColors.color);

    const activeNav = page.locator('.cl-control__nav-link--active').first();
    const navBackground = await activeNav.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect.soft(navBackground).not.toBe(actionColors.background);

    const openTournamentBtn = page.getByRole('link', { name: 'Abrir torneo' }).first();
    const stagesBtn = page.getByRole('link', { name: 'Fases' }).first();
    const [openBox, stagesBox, whiteSpace] = await Promise.all([
      openTournamentBtn.boundingBox(),
      stagesBtn.boundingBox(),
      openTournamentBtn.evaluate((el) => getComputedStyle(el).whiteSpace),
    ]);
    expect.soft(whiteSpace).toBe('nowrap');
    if (openBox && stagesBox) {
      expect.soft(Math.abs(openBox.height - stagesBox.height)).toBeLessThanOrEqual(2);
    }

    const searchInput = page.getByPlaceholder('Buscar torneo...');
    await expect.soft(searchInput).toBeVisible();
  });

  await test.step('list and TV rail stack below the container width threshold', async () => {
    const template = page.locator('.cl-list-with-rail-template');
    const listing = page.locator('.cl-list-with-rail-template__list');
    const rail = page.locator('.cl-list-with-rail-template__rail');
    const placeTemplate = (width: string) =>
      template.evaluate((element, nextWidth) => {
        (element as HTMLElement).style.width = nextWidth;
      }, width);
    try {
      await placeTemplate('1000px');
      const stacked = await Promise.all([
        listing.evaluate((element) => element.getBoundingClientRect().top),
        rail.evaluate((element) => element.getBoundingClientRect().top),
      ]);
      expect.soft(stacked[1]).toBeGreaterThan(stacked[0]);

      await placeTemplate('1024px');
      const columns = await Promise.all([
        listing.evaluate((element) => element.getBoundingClientRect()),
        rail.evaluate((element) => element.getBoundingClientRect()),
      ]);
      expect.soft(columns[0].y).toBe(columns[1].y);
      expect.soft(columns[1].x).toBeGreaterThan(columns[0].x);
    } finally {
      await placeTemplate('');
    }
  });

  await test.step('tournament cards share rows on desktop and stack on mobile', async () => {
    await expect(page.getByRole('heading', { level: 2, name: 'Torneos' })).toBeVisible();
    const cards = page.locator('.cl-entity-card-grid > .cl-card');
    await expect(cards).toHaveCount(TOURNAMENT_COUNT);

    const desktopRows = await cards.evaluateAll((elements) =>
      elements.map((element) => Math.round(element.getBoundingClientRect().y)),
    );
    expect.soft(new Set(desktopRows).size).toBeLessThan(TOURNAMENT_COUNT);

    await page.setViewportSize(MOBILE);
    const mobileRows = await cards.evaluateAll((elements) =>
      elements.map((element) => Math.round(element.getBoundingClientRect().y)),
    );
    expect.soft(new Set(mobileRows).size).toBe(TOURNAMENT_COUNT);
  });

  await test.step('tablet 768px filter search keeps its own row', async () => {
    const tablet = { width: 768, height: 900 };
    await page.setViewportSize(tablet);
    const filterBar = page.locator('.cl-filter-bar');
    const search = page.locator('.cl-filter-bar > .cl-form-field');
    const filters = page.locator('.cl-filter-bar__filters');
    const resultCount = page.locator('.cl-filter-bar__result-count');
    const [barBox, searchBox, filtersBox, countBox] = await Promise.all([
      filterBar.boundingBox(),
      search.boundingBox(),
      filters.boundingBox(),
      resultCount.boundingBox(),
    ]);
    if (!barBox || !searchBox || !filtersBox || !countBox) {
      throw new Error('Dashboard filter controls must have measurable bounds');
    }
    expect.soft(searchBox.width).toBeGreaterThanOrEqual(barBox.width * 0.95);
    expect.soft(filtersBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height);
    expect.soft(countBox.x).toBeGreaterThanOrEqual(filtersBox.x + filtersBox.width);
    expect
      .soft(Math.abs(countBox.y + countBox.height - (filtersBox.y + filtersBox.height)))
      .toBeLessThanOrEqual(1);
    const scrollWidth = await page.evaluate(() =>
      Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    );
    expect.soft(scrollWidth).toBeLessThanOrEqual(tablet.width);
  });

  await test.step('mobile overflow, axe scan, tournament actions, and scroll to activity feed', async () => {
    await page.setViewportSize(MOBILE);
    await expect.soft(page.locator('.cl-control__mobile-header')).toBeVisible();
    await expect.soft(page.locator('.cl-control__nav')).toBeHidden();

    const scrollWidth = await page.evaluate(() =>
      Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    );
    expect.soft(scrollWidth).toBeLessThanOrEqual(MOBILE.width);

    const footer = page.locator('.cl-entity-card-actions').first();
    await expect(footer).toBeVisible();
    const rows = await footer.evaluate((element) => {
      const tops = [...element.children].map((child) =>
        Math.round(child.getBoundingClientRect().top),
      );
      return new Set(tops).size;
    });
    expect.soft(rows).toBeLessThanOrEqual(2);
    await expect
      .soft(footer.getByRole('link', { name: 'Público' }))
      .toHaveAttribute('href', '/liga-mendocina/tournaments/torneo-1');
    await expect
      .soft(footer.getByRole('link', { name: 'Pantalla TV' }))
      .toHaveAttribute('href', '/tv/liga-mendocina/tournaments/torneo-1');
    await expect.soft(page.getByRole('button', { name: 'Participantes CSV' })).toHaveCount(0);

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect
      .soft(
        violations.map(({ id, impact, nodes }) => ({
          id,
          impact,
          targets: nodes.map(({ target }) => target),
        })),
      )
      .toEqual([]);

    const scroll = await page.evaluate(() => {
      const element = document.scrollingElement ?? document.documentElement;
      return { height: element.scrollHeight, viewport: element.clientHeight };
    });
    expect.soft(scroll.height).toBeGreaterThan(scroll.viewport);

    const activityFeed = page.locator('.cl-activity-feed');
    await activityFeed.scrollIntoViewIfNeeded();
    await expect.soft(activityFeed).toBeInViewport();
    const scrolled = await page.evaluate(
      () => (document.scrollingElement ?? document.documentElement).scrollTop,
    );
    expect.soft(scrolled).toBeGreaterThan(0);
  });
});

test('dashboard layout, tablet filter bar, and mobile activity feed in de', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openDashboard(page, 'de');

  await test.step('desktop overflow and axe scan', async () => {
    await expect
      .soft(page.getByRole('heading', { level: 1 }))
      .toHaveCSS('text-transform', 'uppercase');
    const scrollWidth = await page.evaluate(() =>
      Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    );
    expect.soft(scrollWidth).toBeLessThanOrEqual(DESKTOP.width);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect
      .soft(
        violations.map(({ id, impact, nodes }) => ({
          id,
          impact,
          targets: nodes.map(({ target }) => target),
        })),
      )
      .toEqual([]);
  });

  await test.step('tablet 768px filter search keeps its own row', async () => {
    const tablet = { width: 768, height: 900 };
    await page.setViewportSize(tablet);
    const filterBar = page.locator('.cl-filter-bar');
    const search = page.locator('.cl-filter-bar > .cl-form-field');
    const filters = page.locator('.cl-filter-bar__filters');
    const resultCount = page.locator('.cl-filter-bar__result-count');
    const [barBox, searchBox, filtersBox, countBox] = await Promise.all([
      filterBar.boundingBox(),
      search.boundingBox(),
      filters.boundingBox(),
      resultCount.boundingBox(),
    ]);
    if (!barBox || !searchBox || !filtersBox || !countBox) {
      throw new Error('Dashboard filter controls must have measurable bounds');
    }
    expect.soft(searchBox.width).toBeGreaterThanOrEqual(barBox.width * 0.95);
    expect.soft(filtersBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height);
    expect.soft(countBox.x).toBeGreaterThanOrEqual(filtersBox.x + filtersBox.width);
    expect
      .soft(Math.abs(countBox.y + countBox.height - (filtersBox.y + filtersBox.height)))
      .toBeLessThanOrEqual(1);
    const scrollWidth = await page.evaluate(() =>
      Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    );
    expect.soft(scrollWidth).toBeLessThanOrEqual(tablet.width);
  });

  await test.step('mobile overflow, axe scan, and stacked German activity cards', async () => {
    await page.setViewportSize(MOBILE);
    const scrollWidth = await page.evaluate(() =>
      Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
    );
    expect.soft(scrollWidth).toBeLessThanOrEqual(MOBILE.width);

    const feed = page.locator('.cl-activity-feed');
    await expect(feed.getByRole('table')).toBeVisible();
    await expectTablesFitTheirFrame(page, 'stacked');
    await expectNoBrokenWords(page, '.cl-activity-feed');

    const firstCard = feed.getByRole('row').nth(1);
    const labels = await firstCard
      .getByRole('cell')
      .evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-label')));
    expect.soft(labels).toEqual(['Aktion', 'Wer', 'Wann']);

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect
      .soft(
        violations.map(({ id, impact, nodes }) => ({
          id,
          impact,
          targets: nodes.map(({ target }) => target),
        })),
      )
      .toEqual([]);
  });
});

test('dashboard keyboard skip link, export menu, and scope navigation flows', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await openDashboard(page);

  await test.step('skip link is first Tab stop and moves focus past the rail', async () => {
    const skipLink = page.getByRole('link', { name: 'Saltar al contenido' });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Tab');
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();

    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await expect(skipLink).not.toBeInViewport();
    expect(new URL(page.url()).hash).toBe('');

    await page.keyboard.press('Tab');
    const nextStopIsInMain = await page.evaluate(
      () => document.activeElement?.closest('main') !== null,
    );
    expect(nextStopIsInMain).toBe(true);
  });

  await test.step('export menu works from keyboard and returns focus to trigger', async () => {
    const trigger = page.getByRole('button', { name: 'Más acciones' }).first();
    await trigger.focus();
    await page.keyboard.press('Enter');

    const menu = page.getByRole('menu').first();
    await expect(menu).toBeVisible();
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');

    const columnsDialog = page.getByRole('dialog');
    await expect(columnsDialog).toBeVisible();
    await expect(columnsDialog.getByRole('checkbox').nth(0)).toBeChecked();
    await expect(columnsDialog.getByRole('checkbox').nth(1)).not.toBeChecked();
    const download = columnsDialog.getByRole('button').last();
    await download.focus();
    await page.keyboard.press('Enter');

    await expect
      .poll(() =>
        page.evaluate(() => (window as unknown as { __exports?: string[] }).__exports ?? []),
      )
      .not.toHaveLength(0);
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  await test.step('scope rail tracks organization and tournament navigation and wizard shortcut', async () => {
    const organizationScope = page.locator('.cl-context-rail-header[data-scope="organization"]');
    await expect(organizationScope).toBeVisible();
    await expect(organizationScope.getByText('Liga Mendocina')).toBeVisible();

    await page.getByRole('link', { name: 'Torneo Apertura 1' }).click();
    await page.waitForURL(`**/control/${ORG_ALIAS}/tournaments/torneo-1/matches-view`);
    expect(new URL(page.url()).pathname).toBe(
      `/control/${ORG_ALIAS}/tournaments/torneo-1/matches-view`,
    );
    const tournamentScope = page.locator('.cl-context-rail-header[data-scope="tournament"]');
    await expect(tournamentScope).toBeVisible();
    await expect(tournamentScope.getByText('Torneo Apertura 1')).toBeVisible();

    await page.goBack();
    await page.waitForURL(`**/control/${ORG_ALIAS}`);
    await page.getByRole('link', { name: 'Crear torneo' }).click();
    await page.waitForURL(`**/control/${ORG_ALIAS}/tournaments/new`);
    expect(new URL(page.url()).pathname).toBe(`/control/${ORG_ALIAS}/tournaments/new`);
    await expect(page.getByRole('heading', { name: 'Disciplina y plantilla' })).toBeVisible();
  });
});

test('the scope rail and tournament status meet AA contrast in dark and light themes', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.emulateMedia({ colorScheme: 'dark' });
  await openDashboard(page);

  for (const colorScheme of ['dark', 'light'] as const) {
    await test.step(`organization scope rail (${colorScheme})`, async () => {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator('.cl-context-rail-header__scope')).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect.soft(violations.map(({ nodes }) => nodes.map(({ target }) => target))).toEqual([]);
    });
  }

  await page.getByRole('link', { name: 'Torneo Apertura 1' }).first().click();
  const status = page.locator('.cl-context-rail-header__status');
  await expect(status).toBeVisible();

  for (const colorScheme of ['dark', 'light'] as const) {
    await test.step(`tournament scope rail status (${colorScheme})`, async () => {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page })
        .include('.cl-context-rail-header')
        .withRules(['color-contrast'])
        .analyze();
      expect.soft(violations.map(({ nodes }) => nodes.map(({ target }) => target))).toEqual([]);
    });
  }
});
