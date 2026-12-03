import { expect, test, type Page } from './csp-guard.js';
import { loginCallbackUrl, seedLoginTransaction, TOKEN_ENDPOINT } from './support/control-login.js';
import { expectCompleteHeadingOutline } from './support/heading-outline.js';
import { expectNoVisibleIdentifiers } from './support/visible-identifiers.js';

/**
 * Ruleset and stage-configuration editing: a tournament's
 * ruleset override fields are editable and mutation-classified from the
 * dedicated ruleset screen; a blocked field is refused in the UI before any
 * save request is sent; a stage's own configuration override is editable
 * until it is seeded, then the edit action names why it is locked.
 */

const ORG_ALIAS = 'liga-mendocina';
const TOURNAMENT_ALIAS = 'apertura-2026';

async function withTokenEndpoint(page: Page): Promise<void> {
  await page.addInitScript(
    ({ tokenEndpoint }) => {
      window.fetch = async (input, init) => {
        const url = String(input);
        if (url === tokenEndpoint) {
          return Response.json({ access_token: 'e2e-access-token', expires_in: 3600 });
        }
        const handler = (window as unknown as { __route?: (u: string, i?: RequestInit) => unknown })
          .__route;
        const handled = handler ? await handler(url, init) : undefined;
        if (handled !== undefined)
          return Response.json((handled as { body: unknown }).body, {
            status: (handled as { status?: number }).status ?? 200,
          });
        return new Response('Not found', { status: 404 });
      };
    },
    { tokenEndpoint: TOKEN_ENDPOINT },
  );
}

test('edits a ruleset override from the tournament ruleset screen and sees the change immediately', async ({
  page,
}) => {
  await withTokenEndpoint(page);
  let pointsPerWin = 3;
  const fieldPolicies = {
    'scoring.pointsPerWin': {
      permission: { kind: 'replaced' },
      mutationClass: 'blocked_after_results',
      label: 'Points per win',
    },
  };
  const disciplineDefaults = { scoring: { pointsPerWin: 2 } };
  await page.exposeFunction('__route', (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url.endsWith('/ruleset-overrides') && method === 'GET') {
      return {
        body: {
          overrides: { 'scoring.pointsPerWin': pointsPerWin },
          fieldPolicies,
          disciplineDefaults,
        },
      };
    }
    if (url.endsWith('/ruleset-overrides') && method === 'PUT') {
      const body = JSON.parse(String(init?.body)) as {
        overrides: Record<string, unknown>;
      };
      if (typeof body.overrides['scoring.pointsPerWin'] === 'number') {
        pointsPerWin = body.overrides['scoring.pointsPerWin'];
      }
      return {
        body: {
          overrides: { 'scoring.pointsPerWin': pointsPerWin },
          fieldPolicies,
          disciplineDefaults,
        },
      };
    }
    if (url.endsWith('/settings') && method === 'GET') {
      return { body: { name: 'Apertura 2026', featured: false } };
    }
    return undefined;
  });

  const target = `/control/${ORG_ALIAS}/tournaments/${TOURNAMENT_ALIAS}/ruleset`;
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  // The plain-language rule context shows alongside the
  // existing edit field, reflecting the tournament's current override, and
  // its tournament-facts block shows the sibling settings fetch.
  await page.getByText('Reglamento completo').click();
  await expect(page.getByRole('heading', { name: 'Reglas', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Apertura/ })).toBeVisible();
  await expectCompleteHeadingOutline(page, 'tournament ruleset');
  // Shown twice now: the read-only summary's label, and the editor field's own label.
  await expect(page.getByText('Points per win').first()).toBeVisible();
  await expect(page.getByText('Valor actual: 3')).toBeVisible();

  await expect(page.getByLabel('Points per win')).toBeVisible();
  await page.getByLabel('Points per win').fill('4');
  await page.getByRole('button', { name: 'Guardar' }).click();

  await expect(page.getByText('Configuración guardada.')).toBeVisible();
});

test('renders typed controls for boolean/format/union-list fields, saves only the union-list delta, and updates the plain-language summary', async ({
  page,
}) => {
  await withTokenEndpoint(page);
  let overrides: Record<string, unknown> = {
    format: 'round-robin',
    'venuePolicy.neutralGround': false,
    tiebreakers: [],
  };
  const fieldPolicies = {
    format: { permission: { kind: 'replaced' }, mutationClass: 'blocked_after_results' },
    'venuePolicy.neutralGround': {
      permission: { kind: 'replaced' },
      mutationClass: 'safe',
      label: 'Neutral ground required',
    },
    tiebreakers: {
      permission: { kind: 'merged', strategy: 'union-list' },
      mutationClass: 'requires_rebuild',
      label: 'Tiebreakers',
    },
  };
  const disciplineDefaults = { tiebreakers: ['points', 'score-difference'] };
  let lastPutOverrides: Record<string, unknown> | undefined;
  await page.exposeFunction('__route', (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url.endsWith('/ruleset-overrides') && method === 'GET') {
      return { body: { overrides, fieldPolicies, disciplineDefaults } };
    }
    if (url.endsWith('/ruleset-overrides') && method === 'PUT') {
      const body = JSON.parse(String(init?.body)) as { overrides: Record<string, unknown> };
      lastPutOverrides = body.overrides;
      overrides = { ...overrides, ...body.overrides };
      return { body: { overrides, fieldPolicies, disciplineDefaults } };
    }
    return undefined;
  });

  const target = `/control/${ORG_ALIAS}/tournaments/${TOURNAMENT_ALIAS}/ruleset`;
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  // A boolean field is a real checkbox, never a JSON-text input.
  await expect(page.getByRole('checkbox').first()).toBeVisible();
  // A union-list field's "current value" already shows the inherited items.
  await page.getByText('Reglamento completo').click();
  await expect(page.getByText('Valor actual: Puntos, Diferencia de marcador')).toBeVisible();

  // Adding one tiebreaker sends only that addition, not the inherited list.
  const tiebreakersRow = page.getByRole('row').filter({ hasText: 'Tiebreakers' });
  await tiebreakersRow.getByRole('textbox', { name: 'Tiebreakers' }).fill('goals-against');
  await tiebreakersRow.getByRole('button', { name: 'Agregar' }).click();
  await page.getByRole('button', { name: 'Guardar' }).click();

  // The plain-language summary now reflects the real merged effective value.
  await expect(
    page.getByText('Valor actual: Puntos, Diferencia de marcador, Goles en contra'),
  ).toBeVisible();
  expect(lastPutOverrides).toEqual({ tiebreakers: ['goals-against'] });
  // Codes and formats read as names; the typed code survives only in the request, not on the page.
  await expect(page.getByText('Valor actual: Todos contra todos')).toBeVisible();
  await expectNoVisibleIdentifiers(page, [
    'score-difference',
    'goals-against',
    'round-robin',
    'lower_wins',
  ]);
});

test('refuses a blocked ruleset-override edit before the save request is sent', async ({
  page,
}) => {
  await withTokenEndpoint(page);
  let updateCalled = false;
  const fieldPolicies = {
    'scoring.pointsPerWin': {
      permission: { kind: 'replaced' },
      mutationClass: 'blocked_after_results',
      label: 'Points per win',
    },
  };
  const disciplineDefaults = { scoring: { pointsPerWin: 3 } };
  await page.exposeFunction('__route', (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url.endsWith('/ruleset-overrides') && method === 'GET') {
      return {
        body: {
          overrides: { 'scoring.pointsPerWin': 3 },
          fieldPolicies,
          disciplineDefaults,
        },
      };
    }
    if (url.endsWith('/ruleset-overrides/preview') && method === 'POST') {
      return {
        body: {
          fields: [
            {
              field: 'scoring.pointsPerWin',
              blocked: true,
              reason:
                'Field "scoring.pointsPerWin" is blocked after results; use the audited correction workflow',
            },
          ],
        },
      };
    }
    if (url.endsWith('/ruleset-overrides') && method === 'PUT') {
      updateCalled = true;
      return { body: { overrides: { 'scoring.pointsPerWin': 5 } } };
    }
    return undefined;
  });

  const target = `/control/${ORG_ALIAS}/tournaments/${TOURNAMENT_ALIAS}/ruleset`;
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await page.getByLabel('Points per win').fill('5');
  await page.getByRole('button', { name: 'Vista previa' }).click();

  await expect(page.getByText(/audited correction workflow/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  expect(updateCalled).toBe(false);
});

test("edits a stage's configuration override before seeding, then finds it locked once seeded", async ({
  page,
}) => {
  await withTokenEndpoint(page);
  let seeded = false;
  let overtimeEnabled = false;
  await page.exposeFunction('__route', (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (url.endsWith('/stages/1/seeding') && method === 'GET') {
      return {
        body: {
          stageId: 'stage-1',
          format: 'round-robin',
          seeds: [],
          zones: seeded
            ? [
                {
                  matches: [
                    {
                      matchId: 'm-1',
                      bracket: 'main',
                      round: 1,
                      position: 1,
                      status: 'scheduled',
                      slots: [],
                    },
                  ],
                },
              ]
            : [],
          hasRecordedResults: false,
        },
      };
    }
    if (url.endsWith('/stages/1/configuration') && method === 'GET') {
      return { body: { overrides: { segments: { overtimeEnabled } } } };
    }
    if (url.endsWith('/stages/1/promotion-plans') && method === 'GET') {
      return { body: [] };
    }
    if (url.endsWith('/stages/1/configuration') && method === 'PUT') {
      const body = JSON.parse(String(init?.body)) as { overrides: Record<string, unknown> };
      const nextSegments = body.overrides['segments'] as { overtimeEnabled?: boolean } | undefined;
      if (nextSegments?.overtimeEnabled !== undefined)
        overtimeEnabled = nextSegments.overtimeEnabled;
      seeded = true;
      return { body: { overrides: { segments: { overtimeEnabled } } } };
    }
    return undefined;
  });

  const target = `/control/${ORG_ALIAS}/tournaments/${TOURNAMENT_ALIAS}/stages/1/seeding`;
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await expect(page.getByLabel('segments')).toBeVisible();
  await page.getByLabel('segments').fill('{"overtimeEnabled":true}');
  await page.getByRole('button', { name: 'Aplicar' }).click();

  // The session is in-memory only and a reload discards it, same as a real
  // browser refresh — log back in to return to this screen so the assertion
  // below is about the server's now-seeded state, not the session.
  await expect(async () => {
    await page.reload();
    await seedLoginTransaction(page, target);
    await page.goto(loginCallbackUrl(), { timeout: 5000 }).catch((error: Error) => {
      if (!error.message.includes('is interrupted by another navigation')) throw error;
    });
    await page.waitForURL(`**${target}`, { timeout: 5000 });
  }).toPass();

  await expect(page.getByLabel('segments')).toBeDisabled();
  await expect(
    page.getByText(
      'Esta fase ya tiene partidos generados, por lo que su configuración está bloqueada.',
    ),
  ).toBeVisible();
});

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
]) {
  test(`authors multi-condition and ordered multi-action rules on the ruleset screen (${viewport.name})`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await withTokenEndpoint(page);
    let savedScripts: unknown[] = [];
    const vocabulary = {
      hooks: ['event.recorded'],
      entries: [
        {
          kind: 'condition',
          type: 'event_is',
          description: 'Tipo de evento',
          phraseTemplate: 'evento es {{code}}',
          authoring: {
            parameters: [
              {
                name: 'code',
                description: 'Código',
                required: true,
                parameterTypes: ['simple_select'],
                allowExpression: false,
                valueSchema: { enum: ['gol', 'roja'] },
              },
            ],
          },
        },
        {
          kind: 'condition',
          type: 'compare_two_numbers',
          description:
            'Compares two numbers (or two strings); options.onMissing declares what an absent operand means',
          phraseTemplate: '{{op1}} {{comp}} {{op2}}',
          authoring: {
            parameters: [
              {
                name: 'op1',
                description: 'Left operand',
                required: true,
                parameterTypes: ['simple_number'],
                allowExpression: true,
                valueSchema: { type: 'number' },
              },
              {
                name: 'comp',
                description: 'Comparison operator',
                required: true,
                parameterTypes: ['comparator'],
                allowExpression: false,
                valueSchema: { enum: ['=', '!=', '<', '<=', '>', '>='] },
              },
              {
                name: 'op2',
                description: 'Right operand',
                required: true,
                parameterTypes: ['simple_number'],
                allowExpression: true,
                valueSchema: { type: 'number' },
              },
            ],
          },
        },
        {
          kind: 'action',
          type: 'notify',
          description: 'Declares a notification with a stable identity',
          phraseTemplate: 'Notify: {{title}}',
          authoring: {
            parameters: [
              {
                name: 'title',
                description: 'Notification title',
                required: true,
                parameterTypes: ['simple_string'],
                allowExpression: false,
                valueSchema: { type: 'string', minLength: 1 },
              },
            ],
          },
        },
        {
          kind: 'action',
          type: 'audit',
          description: 'Registrar en auditoría',
          phraseTemplate: 'Registrar auditoría',
        },
      ],
    };

    await page.exposeFunction('__route', (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/ruleset-overrides') && method === 'GET') {
        return { body: { overrides: {}, fieldPolicies: {}, disciplineDefaults: {} } };
      }
      if (url.endsWith('/settings') && method === 'GET') {
        return { body: { name: 'Apertura 2026' } };
      }
      if (url.endsWith('/custom-script-vocabulary') && method === 'GET') {
        return { body: vocabulary };
      }
      if (url.endsWith('/custom-scripts') && method === 'GET') {
        return { body: { customScripts: savedScripts } };
      }
      if (url.endsWith('/custom-scripts') && method === 'PUT') {
        const body = JSON.parse(String(init?.body)) as { customScripts: unknown[] };
        savedScripts = body.customScripts;
        return { body: { customScripts: savedScripts } };
      }
      return undefined;
    });

    const target = `/control/${ORG_ALIAS}/tournaments/${TOURNAMENT_ALIAS}/ruleset`;
    await seedLoginTransaction(page, target);
    await page.goto(loginCallbackUrl());
    await page.waitForURL(`**${target}`);

    await page.getByRole('button', { name: '+ Nueva regla' }).click();
    await expect(page.getByText('Siempre', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: '+ Agregar condición' }).click();
    await page.getByRole('button', { name: '+ Agregar condición' }).click();
    const conditionSelects = page.getByLabel('Condición', { exact: true });
    await expect(conditionSelects.nth(0).locator('option[value="compare_two_numbers"]')).toHaveText(
      'Comparar números',
    );
    await conditionSelects.nth(0).selectOption('event_is');
    await page.getByLabel('Código').selectOption('roja');
    await conditionSelects.nth(1).selectOption('compare_two_numbers');
    await page.getByLabel('Valor izquierdo').fill('80');
    await page.getByLabel('Operador').selectOption('>=');
    await page.getByLabel('Valor derecho').fill('75');

    await page.getByRole('button', { name: '+ Agregar acción' }).click();
    await page.getByRole('button', { name: '+ Agregar acción' }).click();
    const actionSelects = page.getByLabel('Acción', { exact: true });
    await expect(actionSelects.nth(0).locator('option[value="notify"]')).toHaveText(
      'Enviar notificación',
    );
    await actionSelects.nth(0).selectOption('notify');
    await page.getByLabel('Título de la notificación').fill('Expulsión tardía');
    await actionSelects.nth(1).selectOption('audit');

    // Reorder action 2 ahead of action 1
    await page.getByRole('button', { name: 'Mover acción hacia arriba' }).nth(1).click();

    await expect(
      page
        .getByText('evento es roja Y 80 >= 75 → Registrar auditoría; Notificar: Expulsión tardía')
        .first(),
    ).toBeVisible();

    // Ensure no horizontal overflow on narrow mobile viewport
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Configuración guardada.')).toBeVisible();

    const persistedRules = (
      savedScripts[0] as {
        script?: { rules?: Array<{ conditions: unknown[]; actions: Array<{ type: string }> }> };
      }
    )?.script?.rules;
    expect(persistedRules).toHaveLength(1);
    expect(persistedRules?.[0]?.conditions).toHaveLength(2);
    expect(persistedRules?.[0]?.actions.map((a) => a.type)).toEqual(['audit', 'notify']);
  });
}
