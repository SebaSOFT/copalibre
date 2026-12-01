import { expect, test, type Page } from './csp-guard.js';
import { loginCallbackUrl, seedLoginTransaction, TOKEN_ENDPOINT } from './support/control-login.js';
import { expectCenteredPageContainer } from './support/public-layout-widths.js';

const REFERENCE_WIDTHS = [375, 768, 1024, 1440] as const;
const EFFECTIVE_200_PERCENT_ZOOM_WIDTH = 188;
const CONTROL_ROUTES = [
  '/control/platform',
  '/control/liga-mendocina',
  '/control/liga-mendocina/roles',
  '/control/liga-mendocina/preferences',
  '/control/liga-mendocina/tournaments/new',
  '/control/liga-mendocina/clubs',
  '/control/liga-mendocina/resources',
  '/control/liga-mendocina/persons/019cf000-0000-7000-8000-000000000004',
  '/control/liga-mendocina/tournaments/apertura-2026/registrations',
  '/control/liga-mendocina/tournaments/apertura-2026/reports',
  '/control/liga-mendocina/tournaments/apertura-2026/matches/019cf000-0000-7000-8000-000000000005',
  '/control/liga-mendocina/tournaments/apertura-2026/matches/019cf000-0000-7000-8000-000000000005/load',
  '/control/liga-mendocina/tournaments/apertura-2026/stages/1/seeding',
  '/control/liga-mendocina/tournaments/apertura-2026/stages/1/standings',
  '/control/liga-mendocina/tournaments/apertura-2026/stages/1/zones',
  '/control/liga-mendocina/tournaments/apertura-2026/stages/1/zones/1/promotion',
  '/control/liga-mendocina/tournaments/apertura-2026/stages/1/schedule',
] as const;

async function expectNoPageOverflow(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => document.body.scrollWidth <= document.documentElement.clientWidth),
    )
    .toBe(true);
  const { clientWidth, scrollWidth } = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.body.scrollWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}

async function installResponsiveControlFixture(page: Page): Promise<void> {
  await page.addInitScript(
    ({ tokenEndpoint }) => {
      window.fetch = async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        if (url === tokenEndpoint) {
          const payload = btoa(JSON.stringify({ scp: 'copalibre.super-admin' }))
            .replaceAll('+', '-')
            .replaceAll('/', '_')
            .replaceAll('=', '');
          return Response.json({ access_token: `e2e.${payload}.scope`, expires_in: 3600 });
        }
        if (url === '/api/organizations/liga-mendocina/tournaments' && method === 'GET') {
          return Response.json([
            {
              tournamentId: '019cf000-0000-7000-8000-000000000001',
              organizationId: '019cf000-0000-7000-8000-000000000002',
              alias: 'apertura-2026',
              name: 'Torneo Apertura con un nombre extraordinariamente largo para revisar contenido',
              rulesetId: '019cf000-0000-7000-8000-000000000003',
              status: 'published',
            },
          ]);
        }
        if (url === '/api/disciplines') {
          return Response.json([
            {
              descriptorId: 'football.default',
              version: '1.0.0',
              name: 'Football',
              supportedFormats: ['round-robin'],
            },
          ]);
        }
        if (url.includes('/custom-script-vocabulary')) {
          return Response.json({ hooks: [], entries: [] });
        }
        if (url.endsWith('/tournaments/apertura-2026/tables')) {
          return Response.json({ layouts: [] });
        }
        if (url.endsWith('/stages/1/zones')) {
          return Response.json([
            {
              zoneId: '019cf000-0000-7000-8000-000000000006',
              stageId: '019cf000-0000-7000-8000-000000000007',
              number: 1,
              name: 'Zona con un nombre extraordinariamente largo',
            },
          ]);
        }
        if (url.endsWith('/stages/1/zones/1/promotion-preview')) {
          return Response.json({ combined: [], bands: {}, trace: [] });
        }
        if (url.endsWith('/stages/1/fixtures')) {
          return Response.json({
            stageId: '019cf000-0000-7000-8000-000000000007',
            fixtures: [],
          });
        }
        if (url.endsWith('/stages/019cf000-0000-7000-8000-000000000007/schedule')) {
          return Response.json({ assignments: [] });
        }
        if (url.includes('/registrations') || url.includes('/display-tokens')) {
          return Response.json([]);
        }
        if (url.endsWith('/console')) {
          return Response.json({
            matchId: '019cf000-0000-7000-8000-000000000005',
            status: 'in-progress',
            result: null,
            liveScores: [
              { entrantId: 'entrant-a', score: 0, statistics: {} },
              { entrantId: 'entrant-b', score: 0, statistics: {} },
            ],
            segments: [],
            runningTimers: [],
            events: [],
            eventDefinitions: [],
            eligiblePersonIds: [],
            rosters: [],
            rosterRoles: [],
            eligibleStaffIds: [],
            segmentPlan: { addable: [] },
            entrants: [
              { entrantId: 'entrant-a', name: 'Club Atlético Norte', abbreviation: 'CAN' },
              { entrantId: 'entrant-b', name: 'Deportivo Cuyo', abbreviation: 'DCU' },
            ],
            capabilities: [],
            projectionVersion: 1,
          });
        }
        if (url === '/events/control/liga-mendocina') {
          return new Response('', { status: 403 });
        }
        return Response.json([]);
      };
    },
    { tokenEndpoint: TOKEN_ENDPOINT },
  );
}

test('Control routes remain visible without page overflow at every reference width', async ({
  page,
}) => {
  await installResponsiveControlFixture(page);
  await seedLoginTransaction(page, '/control/liga-mendocina');
  await page.goto(loginCallbackUrl());
  await page.waitForURL('**/control/liga-mendocina');
  await expect(page.locator('.cl-control')).toBeVisible();

  for (const width of [...REFERENCE_WIDTHS, EFFECTIVE_200_PERCENT_ZOOM_WIDTH]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of CONTROL_ROUTES) {
      await test.step(`${path} at ${width}px`, async () => {
        const previousTitle = await page.title();
        await page.evaluate((nextPath) => {
          history.pushState({}, '', nextPath);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }, path);
        await expect.poll(() => page.title()).not.toBe(previousTitle);
        await expect(page.locator('.cl-control')).toBeVisible();
        await expect(page.locator('main')).toBeVisible();
        await expect(
          page.locator('main').locator('h1, section, [role="alert"], .cl-inline-alert').first(),
        ).toBeVisible();
        await expectNoPageOverflow(page);
      });
    }
  }
});

test('Control form sizing, 200% text size readability, and callback progress width checks', async ({
  page,
}) => {
  await installResponsiveControlFixture(page);
  await seedLoginTransaction(page, '/control/liga-mendocina/tournaments/new');
  await page.goto(loginCallbackUrl());
  await page.waitForURL('**/control/liga-mendocina/tournaments/new');

  await test.step('form controls keep 16px font-size and 44px height', async () => {
    await page.getByRole('button', { name: 'Continuar' }).click();
    const controls = page.locator('main').locator('input.cl-input, button.cl-select');
    await expect(controls.first()).toBeVisible();
    for (const control of await controls.all()) {
      await expect.soft(control).toHaveCSS('font-size', '16px');
      await expect.soft(control).toHaveCSS('min-height', '44px');
      expect.soft((await control.boundingBox())?.height).toBe(44);
    }
  });

  await test.step('dashboard, settings, and venues remain readable at 200% text size', async () => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });

    for (const path of [
      '/control/liga-mendocina',
      '/control/liga-mendocina/preferences',
      '/control/liga-mendocina/resources',
    ]) {
      const previousTitle = await page.title();
      await page.evaluate((nextPath) => {
        history.pushState({}, '', nextPath);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }, path);
      await expect.poll(() => page.title()).not.toBe(previousTitle);
      await expect(page.locator('.cl-control')).toBeVisible();
      await expectNoPageOverflow(page);

      const clippedLabels = await page
        .locator('main h1, main h2, main h3, main label, main button, main [role="button"]')
        .evaluateAll((elements) =>
          elements.flatMap((element) => {
            const style = getComputedStyle(element);
            const clipsWidth = ['hidden', 'clip'].includes(style.overflowX);
            const clipsHeight = ['hidden', 'clip'].includes(style.overflowY);
            const clipped =
              (clipsWidth && element.scrollWidth > element.clientWidth + 1) ||
              (clipsHeight && element.scrollHeight > element.clientHeight + 1);
            return clipped ? [element.textContent?.trim() ?? element.tagName] : [];
          }),
        );
      expect.soft(clippedLabels).toEqual([]);
    }
  });
});

test('/control/callback shows a readable progress state at every reference width', async ({
  page,
}) => {
  await seedLoginTransaction(page, '/control/liga-mendocina');
  await page.addInitScript(
    ({ tokenEndpoint }) => {
      const originalFetch = window.fetch.bind(window);
      window.fetch = (input, init) =>
        String(input) === tokenEndpoint
          ? new Promise<Response>(() => undefined)
          : originalFetch(input, init);
    },
    { tokenEndpoint: TOKEN_ENDPOINT },
  );

  await page.goto(loginCallbackUrl());
  await expect(page.getByText('Completando el acceso…')).toBeVisible();
  for (const width of [...REFERENCE_WIDTHS, EFFECTIVE_200_PERCENT_ZOOM_WIDTH]) {
    await test.step(`callback at ${width}px`, async () => {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByText('Completando el acceso…')).toBeVisible();
      await expectNoPageOverflow(page);
    });
  }
});

test('public type scale, 200% text size, and centred containers hold across viewports', async ({
  page,
}) => {
  await test.step('public root and not-found page keep centred tokenized containers', async () => {
    await expectCenteredPageContainer(page, '/', 'public');
    await expectCenteredPageContainer(page, '/404', 'reading');
  });

  await test.step('public headings and body text follow the responsive type scale', async () => {
    await page.goto('/404');
    await expect(page.locator('h1').first()).toBeVisible();
    await page.evaluate(() => {
      const probe = document.createElement('h1');
      probe.dataset.typeScaleProbe = 'display';
      probe.textContent = 'Display scale';
      probe.style.position = 'absolute';
      probe.style.visibility = 'hidden';
      document.body.append(probe);
    });

    for (const [width, expectedHeading] of [
      [375, 16 * 1.125 ** 3],
      [1440, 16 * 1.2 ** 3],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      const actual = await page.evaluate(() => {
        const heading = document.querySelector('h1');
        const display = document.querySelector('[data-type-scale-probe="display"]');
        if (heading === null || display === null) {
          throw new Error('The responsive type-scale probes were not rendered.');
        }
        return {
          heading: Number.parseFloat(getComputedStyle(heading).fontSize),
          display: Number.parseFloat(getComputedStyle(display).fontSize),
          body: Number.parseFloat(getComputedStyle(document.body).fontSize),
        };
      });

      expect.soft(Math.abs(actual.heading - expectedHeading)).toBeLessThanOrEqual(0.5);
      expect
        .soft(Math.abs(actual.display - (width === 375 ? 16 * 1.125 ** 4 : 16 * 1.2 ** 4)))
        .toBeLessThanOrEqual(0.5);
      expect.soft(Math.abs(actual.body - 16)).toBeLessThanOrEqual(0.5);
      await expectNoPageOverflow(page);
    }
  });

  await test.step('public overview and matches remain readable at 200% text size', async () => {
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const path of [
      '/es/panamericano-demo/tournaments/panamericano-clubes-2025',
      '/es/panamericano-demo/tournaments/panamericano-clubes-2025/matches',
    ]) {
      await page.goto(path);
      await expect(page.locator('main h1').first()).toBeVisible();
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      await expectNoPageOverflow(page);

      const clippedLabels = await page
        .locator('main h1, main h2, main h3, main label, main button, main [role="button"]')
        .evaluateAll((elements) =>
          elements.flatMap((element) => {
            const style = getComputedStyle(element);
            const clipsWidth = ['hidden', 'clip'].includes(style.overflowX);
            const clipsHeight = ['hidden', 'clip'].includes(style.overflowY);
            const clipped =
              (clipsWidth && element.scrollWidth > element.clientWidth + 1) ||
              (clipsHeight && element.scrollHeight > element.clientHeight + 1);
            return clipped ? [element.textContent?.trim() ?? element.tagName] : [];
          }),
        );
      expect.soft(clippedLabels).toEqual([]);
    }
  });
});

test('auth screens remain usable at every reference width and keep 16px mobile email input', async ({
  page,
}) => {
  for (const path of [
    '/control/login',
    '/control/forgot-password',
    '/control/reset-password?token=e2e-reset-token',
  ]) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.locator('form')).toBeVisible();
      for (const width of [...REFERENCE_WIDTHS, EFFECTIVE_200_PERCENT_ZOOM_WIDTH]) {
        await page.setViewportSize({ width, height: 900 });
        await expectNoPageOverflow(page);
      }
      if (path === '/control/login') {
        await page.setViewportSize({ width: 375, height: 812 });
        const email = page.locator('input[type="email"]');
        await email.focus();
        await expect.soft(email).toHaveCSS('font-size', '16px');
      }
    });
  }
});

test('public, TV, and help surfaces have no page overflow at every reference width', async ({
  page,
}) => {
  for (const path of [
    '/',
    '/404',
    '/tv/liga-mendocina/tournaments/apertura-2026',
    '/tv/liga-mendocina/tournaments/apertura-2026/stages/1/matches/1',
    // Help renders through Starlight's own layout, whose theme maps onto the
    // CopaLibre tokens rather than composing the public shell — so it is the one
    // surface a public-route check does not cover. One page per locale direction
    // of the pair the docs gate builds.
    '/help/',
    '/help/standings/strength-of-schedule/',
    '/es/help/',
  ]) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.locator('body')).toBeVisible();
      await expect(page.locator('body > *:not(script):not(style):not(link)').first()).toBeVisible();
      for (const width of [...REFERENCE_WIDTHS, EFFECTIVE_200_PERCENT_ZOOM_WIDTH]) {
        await page.setViewportSize({ width, height: 900 });
        await expectNoPageOverflow(page);
      }
    });
  }
});
