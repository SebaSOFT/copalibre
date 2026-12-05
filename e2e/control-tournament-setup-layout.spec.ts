import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './csp-guard.js';
import { loginCallbackUrl, seedLoginTransaction, TOKEN_ENDPOINT } from './support/control-login.js';
import { expectCompleteHeadingOutline } from './support/heading-outline.js';

/**
 * Tournament setup screens on the shared setup compositions: settings, ruleset and the
 * creation wizard stay inside the page at phone and desktop widths in Spanish and German,
 * pass the axe scan, and keep their own save and navigation behaviour.
 */

const ORG_ALIAS = 'liga-mendocina';
const TOURNAMENT_ALIAS = 'apertura-2026';
const DESKTOP = { width: 1440, height: 900 } as const;
const MOBILE = { width: 375, height: 667 } as const;
const VIEWPORTS = [
  ['mobile', MOBILE],
  ['desktop', DESKTOP],
] as const;
const LANGUAGES = ['es', 'de'] as const;

const FIELD_POLICIES = {
  'scoring.pointsPerWin': {
    permission: { kind: 'replaced' },
    mutationClass: 'safe',
    label: 'Points per win',
  },
  'scoring.pointsPerDraw': {
    permission: { kind: 'replaced' },
    mutationClass: 'safe',
    label: 'Points per draw',
  },
  tiebreakers: {
    permission: { kind: 'merged', strategy: 'union-list' },
    mutationClass: 'safe',
    label: 'Tiebreakers',
  },
};

async function mockApi(
  page: Page,
  options: { readonly disciplines?: readonly Record<string, unknown>[] } = {},
): Promise<{ readonly saved: Record<string, unknown>[] }> {
  const saved: Record<string, unknown>[] = [];
  await page.addInitScript(
    ({ tokenEndpoint }) => {
      window.fetch = async (input, init) => {
        const url = String(input);
        if (url === tokenEndpoint) {
          return Response.json({ access_token: 'e2e-access-token', expires_in: 3600 });
        }
        const handler = (
          window as unknown as {
            __route?: (u: string, i?: { method?: string; body?: string }) => Promise<unknown>;
          }
        ).__route;
        const handled = handler
          ? ((await handler(url, {
              method: init?.method,
              body: typeof init?.body === 'string' ? init.body : undefined,
            })) as { body: unknown; status?: number } | null)
          : null;
        if (handled) return Response.json(handled.body, { status: handled.status ?? 200 });
        return new Response('Not found', { status: 404 });
      };
    },
    { tokenEndpoint: TOKEN_ENDPOINT },
  );
  let overrides: Record<string, unknown> = {
    'scoring.pointsPerWin': 3,
    'scoring.pointsPerDraw': 1,
  };
  await page.exposeFunction('__route', (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method ?? 'GET';
    if (url.endsWith('/ruleset-overrides') && method === 'GET') {
      return {
        body: {
          overrides,
          fieldPolicies: FIELD_POLICIES,
          disciplineDefaults: { scoring: { pointsPerWin: 2, pointsPerDraw: 1 } },
        },
      };
    }
    if (url.endsWith('/ruleset-overrides') && method === 'PUT') {
      const body = JSON.parse(String(init?.body)) as { overrides: Record<string, unknown> };
      saved.push(body.overrides);
      overrides = { ...overrides, ...body.overrides };
      return {
        body: {
          overrides,
          fieldPolicies: FIELD_POLICIES,
          disciplineDefaults: { scoring: { pointsPerWin: 2, pointsPerDraw: 1 } },
        },
      };
    }
    if (url.endsWith('/settings') && method === 'GET') {
      return {
        body: {
          name: 'Apertura 2026',
          region: 'Cuyo',
          capacity: 16,
          featured: false,
          includesMinors: false,
          showYouthProfiles: false,
        },
      };
    }
    if (url === '/api/organizations?mine=true' && method === 'GET') {
      return {
        body: [
          {
            organizationId: 'org-1',
            organizationAlias: ORG_ALIAS,
            organizationName: 'Liga Mendocina',
            role: 'admin',
          },
        ],
      };
    }
    if (url === '/api/disciplines' && method === 'GET') {
      return {
        body: options.disciplines ?? [
          {
            descriptorId: 'football.default',
            version: '1.0.0',
            name: 'Futbol',
            supportedFormats: ['round-robin'],
          },
        ],
      };
    }
    if (url.includes('custom-script-vocabulary')) return { body: { hooks: [], entries: [] } };
    if (url.includes('/events/control/')) return { body: [], status: 403 };
    return { body: [] };
  });
  return { saved };
}

async function open(page: Page, target: string, language: 'es' | 'de'): Promise<void> {
  await page.addInitScript((value) => localStorage.setItem('copalibre.language', value), language);
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);
  await page.evaluate(() => document.fonts.ready);
}

const SCREENS = [
  ['settings', `/control/${ORG_ALIAS}/tournaments/${TOURNAMENT_ALIAS}/settings`],
  ['ruleset', `/control/${ORG_ALIAS}/tournaments/${TOURNAMENT_ALIAS}/ruleset`],
  ['wizard', `/control/${ORG_ALIAS}/tournaments/new`],
] as const;

async function navigateInControl(page: Page, target: string): Promise<void> {
  const previousTitle = await page.title();
  await page.evaluate((nextPath) => {
    history.pushState({}, '', nextPath);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, target);
  await expect.poll(() => new URL(page.url()).pathname).toBe(target);
  await expect.poll(() => page.title()).not.toBe(previousTitle);
}

for (const language of LANGUAGES) {
  test(`setup screens pass overflow, outline, and axe checks at desktop and mobile in ${language}`, async ({
    page,
  }) => {
    await mockApi(page);
    await page.setViewportSize(MOBILE);
    await open(page, SCREENS[0][1], language);

    for (const [index, [screen, target]] of SCREENS.entries()) {
      if (index > 0) await navigateInControl(page, target);
      for (const [viewportName, viewport] of VIEWPORTS) {
        await test.step(`${screen} (${viewportName}, ${language})`, async () => {
          await page.setViewportSize(viewport);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await expectCompleteHeadingOutline(page, `${screen} in ${language} (${viewportName})`);

          const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
          expect.soft(scrollWidth).toBeLessThanOrEqual(viewport.width);

          const { violations } = await new AxeBuilder({ page }).analyze();
          expect
            .soft(
              violations.map(({ id, impact, nodes }) => ({
                id,
                impact,
                targets: nodes.map(({ target: node }) => node),
              })),
            )
            .toEqual([]);
        });
      }
    }
  });
}

test('the ruleset shows the unsaved bar for two edits, Reset restores them and Save sends only the changes', async ({
  page,
}) => {
  const { saved } = await mockApi(page);
  await page.setViewportSize(DESKTOP);
  await open(page, SCREENS[1][1], 'es');

  const win = page.getByLabel('Points per win');
  const draw = page.getByLabel('Points per draw');
  await expect(win).toHaveValue('3');
  await expect(page.getByRole('status')).toHaveCount(0);

  await win.fill('4');
  await draw.fill('2');
  const bar = page.getByRole('status');
  await expect(bar).toContainText('2 cambios sin guardar');
  await expect(bar.getByRole('list')).toContainText('Points per win');
  await expect(bar.getByRole('list')).toContainText('Points per draw');

  await bar.getByRole('button', { name: 'Restablecer' }).click();
  await expect(win).toHaveValue('3');
  await expect(draw).toHaveValue('1');
  await expect(page.getByRole('status')).toHaveCount(0);

  await win.fill('5');
  await page.getByRole('status').getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Configuración guardada.')).toBeVisible();
  expect(saved).toEqual([{ 'scoring.pointsPerWin': 5 }]);
});

test('the wizard lays out the responsive emblem split on Step 2 and advances across all 4 steps', async ({
  page,
}) => {
  await mockApi(page);
  await page.setViewportSize(DESKTOP);
  await open(page, SCREENS[2][1], 'es');

  await expect(page.getByText('Siguiente: Identidad y cupo')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar al siguiente paso' }).click();

  await test.step('desktop 4/8 split and 768px restack', async () => {
    const split = page.locator('.cl-wizard-step-split');
    const emblem = split.locator(':scope > :nth-child(1)');
    const fields = split.locator(':scope > :nth-child(2)');
    await expect(emblem.getByLabel('Subir escudo', { exact: false })).toBeVisible();
    await expect(fields.getByLabel(/^Nombre/)).toBeVisible();
    await expect(fields.getByTestId('wizard-url-preview')).toBeVisible();

    const [emblemBox, fieldsBox] = await Promise.all([emblem.boundingBox(), fields.boundingBox()]);
    if (emblemBox === null || fieldsBox === null) throw new Error('step 2 panes are not laid out');
    // The 4/8 media-form split: the emblem column first and half as wide as the fields column.
    expect.soft(emblemBox.x + emblemBox.width).toBeLessThanOrEqual(fieldsBox.x);
    expect.soft(fieldsBox.width).toBeGreaterThan(emblemBox.width * 1.6);
    expect.soft(fieldsBox.width).toBeLessThan(emblemBox.width * 2.4);

    await page.setViewportSize({ width: 768, height: 900 });
    const [stackedEmblem, stackedFields] = await Promise.all([
      emblem.boundingBox(),
      fields.boundingBox(),
    ]);
    if (stackedEmblem === null || stackedFields === null) throw new Error('step 2 did not restack');
    expect.soft(stackedEmblem.y + stackedEmblem.height).toBeLessThanOrEqual(stackedFields.y);
    expect
      .soft(await page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(768);
  });

  await test.step('step 2 emblem helper is unclipped above footer and stepper labels center', async () => {
    const helper = page.getByText('Opcional. Se agrega cuando el torneo está creado.');
    const footer = page.locator('.cl-wizard-shell__actions');
    const stepLabel = page.locator('.cl-wizard-step-label').first();
    const [helperBox, footerBox, labelAlign] = await Promise.all([
      helper.boundingBox(),
      footer.boundingBox(),
      stepLabel.evaluate((el) => getComputedStyle(el).textAlign),
    ]);
    if (helperBox === null || footerBox === null) {
      throw new Error('wizard step 2 helper or footer missing bounding box');
    }
    expect.soft(helperBox.y + helperBox.height).toBeLessThan(footerBox.y);
    expect.soft(labelAlign).toBe('center');
  });

  await test.step('next-step label updates after step 2 fields are filled and Edit URL toggles alias', async () => {
    await page.setViewportSize(DESKTOP);
    await expect(page.getByText('Siguiente: Fases y reglas')).toBeVisible();
    await page.getByLabel(/^Nombre/).fill('Apertura 2026');
    await expect(page.getByTestId('wizard-url-preview')).toContainText('apertura-2026');
    await page.getByRole('button', { name: 'Editar URL' }).click();
    await expect(page.getByLabel('Alias')).toHaveValue('apertura-2026');
    await page
      .getByRole('radio', { name: 'No, este torneo no tiene participantes menores de edad' })
      .check();
    await page.getByRole('button', { name: 'Continuar al siguiente paso' }).click();
    await expect(page.getByText('Siguiente: Inscripción y confirmación')).toBeVisible();
  });

  await test.step('wizard Step 1 meets AA contrast in dark and light themes', async () => {
    await open(page, SCREENS[2][1], 'es');
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme });
      await expect(page.getByRole('radiogroup', { name: 'Elegí la disciplina' })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect.soft(violations.map(({ nodes }) => nodes.map(({ target }) => target))).toEqual([]);
    }
  });
});

test('control login emits an SSR shell before client JS hydration', async ({ request }) => {
  const response = await request.get('/control/login');
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain('id="control-ssr-shell"');
  expect(html).toContain('CopaLibre');
});

test('the tournament overview meets AA contrast in dark and light themes', async ({ page }) => {
  await mockApi(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, `/control/${ORG_ALIAS}/tournaments/${TOURNAMENT_ALIAS}`, 'es');

  for (const colorScheme of ['dark', 'light'] as const) {
    await test.step(`${colorScheme} theme AA contrast`, async () => {
      await page.emulateMedia({ colorScheme });
      await expect(page.locator('.cl-context-rail-header__scope').first()).toBeVisible();

      const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect.soft(violations.map(({ nodes }) => nodes.map(({ target }) => target))).toEqual([]);
    });
  }
});

test('wizard Step 3 compact rules table contains long tiebreakers and tiebreakers editor renders objects without [object Object]', async ({
  page,
}) => {
  await mockApi(page, {
    disciplines: [
      {
        descriptorId: 'football.default',
        version: '1.0.0',
        name: 'Futbol',
        supportedFormats: ['round-robin'],
        defaults: {
          scoring: { pointsPerWin: 3 },
          tiebreakers: [
            'points',
            'score-difference',
            {
              label: { en: 'Goal Average', es: 'Promedio de goles' },
              ratio: { numerator: 'goals-for', denominator: 'goals-against' },
              statisticCode: 'goal-average',
            },
            'goals-for',
            { direction: 'lower_wins', statisticCode: 'goals-against' },
          ],
        },
        fieldPolicies: {
          'scoring.pointsPerWin': {
            permission: { kind: 'replaced' },
            mutationClass: 'blocked_after_results',
            label: { en: 'Points per win', es: 'Puntos por victoria' },
          },
          tiebreakers: {
            permission: { kind: 'merged', strategy: 'union-list' },
            mutationClass: 'requires_rebuild',
            label: { en: 'Tiebreakers', es: 'Desempates' },
          },
        },
      },
    ],
  });
  await page.setViewportSize(DESKTOP);
  await open(page, SCREENS[2][1], 'es');

  // Step 1 -> Step 2 -> Step 3
  await page.getByRole('button', { name: 'Continuar al siguiente paso' }).click();
  await page.getByLabel(/^Nombre/).fill('Apertura 2026');
  await page
    .getByRole('radio', { name: 'No, este torneo no tiene participantes menores de edad' })
    .check();
  await page.getByRole('button', { name: 'Continuar al siguiente paso' }).click();

  const rulesTable = page.locator('.cl-rule-summary-table');
  await expect(rulesTable).toBeVisible();

  const tiebreakerRow = rulesTable
    .locator('.cl-rule-summary-row')
    .filter({ hasText: 'Desempates' });
  await expect(tiebreakerRow).toContainText(
    'Puntos, Diferencia de marcador, Promedio de goles, Goles a favor, Goles en contra',
  );

  for (const [viewportName, viewport] of [
    ['desktop', DESKTOP],
    ['mobile', MOBILE],
  ] as const) {
    await test.step(`compact rules table layout at ${viewportName}`, async () => {
      await page.setViewportSize(viewport);
      const overflow = await rulesTable.evaluate((el) => ({
        tableOverflow: el.scrollWidth > el.clientWidth,
        docOverflow: document.documentElement.scrollWidth > window.innerWidth,
      }));
      expect(overflow).toEqual({ tableOverflow: false, docOverflow: false });

      const [rowBox, labelBox, valueBox] = await Promise.all([
        tiebreakerRow.boundingBox(),
        tiebreakerRow.locator('.cl-rule-summary-row__label').boundingBox(),
        tiebreakerRow.locator('.cl-rule-summary-row__value').boundingBox(),
      ]);
      if (rowBox === null || labelBox === null || valueBox === null) {
        throw new Error('tiebreaker summary row boxes not laid out');
      }
      expect(labelBox.width).toBeGreaterThanOrEqual(80);
      expect(labelBox.height).toBeLessThanOrEqual(44);
      expect(valueBox.x + valueBox.width).toBeLessThanOrEqual(rowBox.x + rowBox.width + 1);
    });
  }

  await page.setViewportSize(DESKTOP);
  const rulesDisclosure = page.getByTestId('wizard-rules-disclosure');
  await rulesDisclosure.locator('summary').click();

  const tiebreakersList = rulesDisclosure.getByRole('list', { name: 'Desempates order' });
  await expect(tiebreakersList).toBeVisible();
  await expect(rulesDisclosure).not.toContainText('[object Object]');
  await expect(tiebreakersList).toContainText('1. Puntos');
  await expect(tiebreakersList).toContainText('3. Promedio de goles');
  await expect(tiebreakersList).toContainText('5. Goles en contra');

  const addButton = rulesDisclosure.locator('.cl-list-editor__add-row > .cl-btn');
  await expect(addButton).toBeVisible();
  const addButtonMetrics = await addButton.evaluate((el) => ({
    height: el.getBoundingClientRect().height,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(addButtonMetrics.height).toBeLessThanOrEqual(52);
  expect(addButtonMetrics.scrollWidth).toBeLessThanOrEqual(addButtonMetrics.clientWidth + 1);
});

test('wizard Step 3 double-elimination preview separates bands, unclips connectors, and scales zoom bounds', async ({
  page,
}) => {
  await mockApi(page, {
    disciplines: [
      {
        descriptorId: 'football.default',
        version: '1.0.0',
        name: 'Futbol',
        supportedFormats: ['round-robin', 'double-elimination'],
      },
    ],
  });
  await page.setViewportSize(DESKTOP);
  await open(page, SCREENS[2][1], 'es');

  // Step 1 -> Step 2 -> Step 3
  await page.getByRole('button', { name: 'Continuar al siguiente paso' }).click();
  await page.getByLabel(/^Nombre/).fill('Apertura 2026');
  await page
    .getByRole('radio', { name: 'No, este torneo no tiene participantes menores de edad' })
    .check();
  await page.getByRole('button', { name: 'Continuar al siguiente paso' }).click();

  await page.locator('#stage-1-format').selectOption('double-elimination');

  const preview = page.getByTestId('stage-structure-preview');
  await expect(preview).toBeVisible();
  await expect(preview.getByText('75%')).toBeVisible();

  const bands = [
    ['winners', 'Llave superior'],
    ['losers', 'Llave inferior'],
    ['grand-final', 'Gran final'],
  ] as const;

  for (const [bracket, label] of bands) {
    const header = preview.locator(`[data-bracket-band="${bracket}"]`);
    await expect(header).toBeVisible();
    await expect(header).toHaveText(label);

    const headerBox = await header.boundingBox();
    if (headerBox === null) throw new Error(`Missing band header box for ${bracket}`);

    const nodes = preview.locator(`[data-bracket="${bracket}"]`);
    const nodeCount = await nodes.count();
    expect(nodeCount).toBeGreaterThan(0);

    let minNodeY = Number.POSITIVE_INFINITY;
    for (let index = 0; index < nodeCount; index += 1) {
      const node = nodes.nth(index);
      await expect(node).not.toContainText(label);
      const box = await node.boundingBox();
      if (box === null) throw new Error(`Missing node box in ${bracket}`);
      minNodeY = Math.min(minNodeY, box.y);
    }
    expect(headerBox.y + headerBox.height).toBeLessThanOrEqual(minNodeY + 1);
  }

  // Minor losers cards carry compact upper-bracket drop tags; major round does not.
  await expect(preview.locator('[data-match="LB-R1-M1"]')).toContainText('↓ Sup. R1');
  await expect(preview.locator('[data-match="LB-R2-M1"]')).toContainText('↓ Sup. R2');
  await expect(preview.locator('[data-match="LB-R3-M1"]')).not.toContainText('↓ Sup.');
  await expect(preview.locator('[data-match="LB-R4-M1"]')).toContainText('↓ Sup. R3');

  // Grand final sits right of both finals and vertically between them.
  const [wbFinalBox, lbFinalBox, gf1Box] = await Promise.all([
    preview.locator('[data-match="WB-R3-M1"]').boundingBox(),
    preview.locator('[data-match="LB-R4-M1"]').boundingBox(),
    preview.locator('[data-match="GF-R1-M1"]').boundingBox(),
  ]);
  if (wbFinalBox === null || lbFinalBox === null || gf1Box === null) {
    throw new Error('Missing final node bounding boxes');
  }
  expect(gf1Box.x).toBeGreaterThan(wbFinalBox.x + wbFinalBox.width);
  expect(gf1Box.x).toBeGreaterThan(lbFinalBox.x + lbFinalBox.width);
  expect(gf1Box.y).toBeGreaterThan(wbFinalBox.y);
  expect(gf1Box.y).toBeLessThan(lbFinalBox.y);

  // SVG connectors are unclipped and span every LB round + Grand Final without cross-band lines.
  const svg = preview.locator('[role="group"] svg');
  const svgStyle = await svg.evaluate((el) => {
    const computed = getComputedStyle(el);
    return {
      maxWidth: computed.maxWidth,
      overflow: computed.overflow,
      attrWidth: Number(el.getAttribute('width')),
      attrHeight: Number(el.getAttribute('height')),
    };
  });
  expect(svgStyle.maxWidth).toBe('none');
  expect(svgStyle.overflow).toBe('visible');

  const polylineCount = await svg.locator('polyline').count();
  // 8-entrant DE without cross-band drops: 6 (WB) + 5 (LB) + 2 (GF-R1) + 2 (GF-R2) = 15 polylines
  expect(polylineCount).toBe(15);

  // Zooming out to 50% sizes the scroll bounds to half of the canvas dimensions.
  await preview.getByRole('button', { name: 'Alejar' }).click();
  await expect(preview.getByText('50%')).toBeVisible();
  const boundsSize = await preview
    .getByTestId('bracket-zoom-bounds')
    .evaluate((el) => ({ width: el.clientWidth, height: el.clientHeight }));
  expect(boundsSize.width).toBeCloseTo(svgStyle.attrWidth * 0.5, 0);
  expect(boundsSize.height).toBeCloseTo(svgStyle.attrHeight * 0.5, 0);
});
