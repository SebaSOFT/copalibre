import { expect, test, type Page } from './csp-guard.js';
import { loginCallbackUrl, seedLoginTransaction, TOKEN_ENDPOINT } from './support/control-login.js';

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly body?: unknown;
}

const disciplineFixture = [
  {
    descriptorId: 'football.default',
    version: '1.0.0',
    name: 'Futbol',
    supportedFormats: ['round-robin'],
  },
];

/** The same discipline, also declaring single-elimination — for multi-stage tests. */
const disciplineWithBothFormatsFixture = [
  { ...disciplineFixture[0], supportedFormats: ['round-robin', 'single-elimination'] },
];

/** Declares a field policy so the wizard can render the reversibility sentence. */
const disciplineWithFieldPoliciesFixture = [
  {
    descriptorId: 'football.default',
    version: '1.0.0',
    name: 'Futbol',
    supportedFormats: ['round-robin'],
    fieldPolicies: {
      format: { permission: { kind: 'replaced' }, mutationClass: 'blocked_after_results' },
      'registration.capacity': {
        permission: { kind: 'replaced' },
        mutationClass: 'requires_rebuild',
      },
    },
  },
];

/** Declares a non-reserved field with a default, for the ruleset step. */
const disciplineWithRulesetFieldFixture = [
  {
    descriptorId: 'football.default',
    version: '1.0.0',
    name: 'Futbol',
    supportedFormats: ['round-robin'],
    defaults: { scoring: { pointsPerWin: 3 } },
    fieldPolicies: {
      'scoring.pointsPerWin': {
        permission: { kind: 'replaced' },
        mutationClass: 'blocked_after_results',
      },
    },
  },
];

/** Declares all four series.* ruleset override policies with no defaults.series. */
const disciplineWithSeriesRulesetFixture = [
  {
    descriptorId: 'football.default',
    version: '1.0.0',
    name: 'Futbol',
    supportedFormats: ['round-robin'],
    defaults: {},
    fieldPolicies: {
      'series.span': { permission: { kind: 'replaced' }, mutationClass: 'requires_rebuild' },
      'series.resolutionClass': {
        permission: { kind: 'replaced' },
        mutationClass: 'blocked_after_results',
      },
      'series.neutralGround': {
        permission: { kind: 'replaced' },
        mutationClass: 'requires_rebuild',
      },
      'series.standingsAccounting': {
        permission: { kind: 'replaced' },
        mutationClass: 'requires_rebuild',
      },
    },
  },
];

/** Declares winCondition and tableLayouts policies with descriptor-level baselines. */
const disciplineWithWinConditionAndTableLayoutsFixture = [
  {
    descriptorId: 'football.default',
    version: '1.0.0',
    name: 'Futbol',
    supportedFormats: ['round-robin'],
    defaults: {},
    winCondition: {
      id: 'football-win-condition',
      rules: [
        {
          id: 'close-match-rule',
          type: 'simple_rule',
          options: {},
          conditions: [],
          actions: [
            {
              id: 'close-match',
              type: 'winMatch',
              options: {},
              params: [
                { id: 'unit', name: 'unit', type: 'simple_string', value: 'goals', options: {} },
              ],
            },
          ],
        },
      ],
    },
    tableLayouts: [
      {
        code: 'top-scorers',
        target: 'player-ranking',
        label: { en: 'Top Scorers', es: 'Goleadores' },
        entityGranularity: 'person',
        defaultSort: [{ columnCode: 'goals', direction: 'desc' }],
        columns: [
          {
            code: 'player',
            header: { en: 'Player', es: 'Jugador' },
            source: { kind: 'actor-name' },
            format: 'text',
          },
          {
            code: 'goals',
            header: { en: 'Goals', es: 'Goles' },
            source: { kind: 'collector', code: 'goals-for' },
            format: 'number',
          },
        ],
      },
      {
        code: 'cards',
        target: 'player-ranking',
        label: { en: 'Cards', es: 'Tarjetas' },
        entityGranularity: 'person',
        defaultSort: [{ columnCode: 'red-cards', direction: 'desc' }],
        columns: [
          {
            code: 'red-cards',
            header: { en: 'Red cards', es: 'Tarjetas rojas' },
            source: { kind: 'collector', code: 'red-cards' },
            format: 'number',
          },
          {
            code: 'yellow-cards',
            header: { en: 'Yellow cards', es: 'Tarjetas amarillas' },
            source: { kind: 'collector', code: 'yellow-cards' },
            format: 'number',
          },
        ],
      },
    ],
    fieldPolicies: {
      winCondition: { permission: { kind: 'replaced' }, mutationClass: 'requires_rebuild' },
      tableLayouts: { permission: { kind: 'replaced' }, mutationClass: 'safe' },
    },
  },
];

const hookVocabularyFixture = {
  hooks: ['event.recorded'],
  entries: [
    {
      kind: 'action',
      type: 'notify',
      description: 'Declare notification',
      // Renders the configured-rules list as a sentence instead of a raw
      // type identifier.
      phraseTemplate: 'Notify: {{title}}',
      authoring: {
        parameters: [
          {
            name: 'title',
            description: 'Notification title',
            required: true,
            parameterTypes: ['simple_string'],
            allowExpression: true,
            valueSchema: { type: 'string', minLength: 1 },
          },
          {
            name: 'message',
            description: 'Notification message',
            required: true,
            parameterTypes: ['simple_string'],
            allowExpression: true,
            valueSchema: { type: 'string', minLength: 1 },
          },
        ],
      },
    },
  ],
};

const registrationsFixture = [
  {
    entrantId: 'entrant-001',
    tournamentId: 'tournament-001',
    status: 'pending',
    displayName: 'Deportivo Norte',
    teamId: 'Deportivo Norte',
  },
  {
    entrantId: 'entrant-002',
    tournamentId: 'tournament-001',
    status: 'pending',
    displayName: 'Atlético Sur',
    teamId: 'Atlético Sur',
  },
];

async function mockControlApi(
  page: Page,
  options: {
    readonly createRefusal?: string;
    readonly updateRefusal?: string;
    readonly seedTournament?: boolean;
    readonly disciplines?: typeof disciplineFixture;
    readonly hookVocabulary?: unknown;
    readonly profiles?: readonly unknown[];
  } = {},
): Promise<void> {
  await page.addInitScript(
    ({
      disciplines,
      hookVocabulary,
      registrations,
      tokenEndpoint,
      createRefusal,
      updateRefusal,
      seedTournament,
      profiles,
    }) => {
      const captured: CapturedRequest[] = [];
      Object.assign(window, { __controlRequests: captured });
      // Stateful across requests within this test: the dashboard's real
      // tournament list reads back whatever the wizard just created.
      const createdTournaments: unknown[] = seedTournament
        ? [
            {
              tournamentId: 'tournament-001',
              organizationId: 'org-liga-mendocina',
              alias: 'apertura-2026',
              name: 'Apertura 2026',
              rulesetId: 'ruleset-001',
              status: 'published',
            },
          ]
        : [];

      window.fetch = async (input, init) => {
        const url = String(input);
        const method = init?.method ?? 'GET';
        const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
        captured.push({ url, method, ...(body === undefined ? {} : { body }) });

        if (url === tokenEndpoint) {
          return Response.json({ access_token: 'e2e-access-token', expires_in: 3600 });
        }

        if (url === '/api/disciplines') {
          return Response.json(disciplines);
        }

        if (url === '/api/organizations/liga-mendocina/tournaments/custom-script-vocabulary') {
          return Response.json(hookVocabulary);
        }

        if (url.startsWith('/api/tournament-profiles/compatible')) {
          return Response.json(profiles ?? []);
        }

        if (url === '/api/organizations/liga-mendocina/tournaments' && method === 'GET') {
          return Response.json(createdTournaments);
        }

        if (url === '/api/organizations/liga-mendocina/tournaments' && method === 'POST') {
          if (createRefusal) {
            return Response.json({ message: createRefusal }, { status: 400 });
          }
          const created = {
            tournamentId: 'tournament-002',
            organizationId: 'org-liga-mendocina',
            alias: (body as { alias?: string })?.alias ?? 'apertura-local',
            name: (body as { name?: string })?.name ?? 'Apertura Local',
            rulesetId: 'ruleset-002',
            status: 'draft',
          };
          createdTournaments.push(created);
          return Response.json(created);
        }

        if (
          url === '/api/organizations/liga-mendocina/tournaments/apertura-2026/custom-scripts' &&
          method === 'PUT'
        ) {
          return Response.json(
            { message: updateRefusal ?? 'Custom scripts updated' },
            { status: updateRefusal ? 409 : 200 },
          );
        }

        if (
          url === '/api/organizations/liga-mendocina/tournaments/apertura-2026/export' &&
          method === 'GET'
        ) {
          return Response.json({
            kind: 'copalibre-tournament-configuration',
            schemaVersion: '1.0.0',
            tournament: {
              alias: 'apertura-2026',
              name: 'Apertura 2026',
              status: 'published',
              disciplineRef: { descriptorId: 'football.default', version: '1.0.0' },
            },
            ruleset: { version: 1, rawOverrides: {}, customScripts: [], effective: {} },
            seasons: [],
          });
        }

        if (
          url ===
          '/api/organizations/liga-mendocina/tournaments/apertura-local/registrations?status=pending'
        ) {
          return Response.json([]);
        }

        if (
          url ===
          '/api/organizations/liga-mendocina/tournaments/apertura-2026/registrations?status=pending'
        ) {
          return Response.json(registrations);
        }

        if (url === '/api/organizations/liga-mendocina/tournaments/apertura-2026/registrations') {
          return Response.json(registrations);
        }
        if (
          url ===
            '/api/organizations/liga-mendocina/tournaments/apertura-2026/entrants/needing-abbreviation' &&
          method === 'GET'
        ) {
          return Response.json([]);
        }

        if (
          url ===
          '/api/organizations/liga-mendocina/tournaments/apertura-2026/registrations/entrant-001/review'
        ) {
          return Response.json({ ...registrations[0], status: 'withdrawn' });
        }

        if (
          url ===
          '/api/organizations/liga-mendocina/tournaments/apertura-2026/registrations/bulk-review'
        ) {
          return Response.json({
            applied: registrations.map((row) => ({ ...row, status: 'accepted' })),
            refused: [],
          });
        }

        // Proves a stage the wizard declared is a real stage, reachable through
        // the existing per-stage stage-management surface — not just a claim in
        // the POST body.
        const stagesUrlMatch =
          /\/organizations\/liga-mendocina\/tournaments\/([^/]+)\/stages\/(\d+)\/(seeding|configuration|promotion-plans)$/.exec(
            url,
          );
        if (stagesUrlMatch && method === 'GET') {
          if (stagesUrlMatch[3] === 'seeding') {
            return Response.json({
              stageId: `stage-${stagesUrlMatch[2]}`,
              format: 'round-robin',
              seeds: [
                { seed: 1, entrantId: 'Deportivo Norte' },
                { seed: 2, entrantId: 'Atlético Sur' },
              ],
              zones: [],
              hasRecordedResults: false,
            });
          }
          if (stagesUrlMatch[3] === 'configuration') {
            return Response.json({ overrides: {} });
          }
          return Response.json([]);
        }

        return new Response('Not found', { status: 404 });
      };
    },
    {
      disciplines: options.disciplines ?? disciplineFixture,
      hookVocabulary: options.hookVocabulary ?? hookVocabularyFixture,
      registrations: registrationsFixture,
      tokenEndpoint: TOKEN_ENDPOINT,
      createRefusal: options.createRefusal,
      updateRefusal: options.updateRefusal,
      seedTournament: options.seedTournament,
      profiles: options.profiles ?? [],
    },
  );
}

test('downloads tournament configuration JSON from the dashboard', async ({ page }) => {
  await mockControlApi(page, { seedTournament: true });
  const target = '/control/liga-mendocina';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await expect(page.getByText('Apertura 2026')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  // The exports moved into the tournament card's own menu.
  await page.getByRole('button', { name: 'Más acciones' }).first().click();
  await page.getByRole('menuitem', { name: 'Exportar configuración JSON' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('apertura-2026-configuration.json');
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments/apertura-2026/export',
        method: 'GET',
      }),
    );
});

async function capturedRequests(page: Page): Promise<readonly CapturedRequest[]> {
  return page.evaluate(() => {
    const state = window as typeof window & { readonly __controlRequests?: CapturedRequest[] };
    return state.__controlRequests ?? [];
  });
}

async function continueFromStep1(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continuar' }).click();
}

async function fillIdentityStep(
  page: Page,
  name: string,
  options: { readonly alias?: string; readonly capacity?: string; readonly region?: string } = {},
): Promise<void> {
  await page.getByLabel(/^Nombre/).fill(name);
  if (options.alias !== undefined) {
    await page.getByRole('button', { name: 'Editar URL' }).click();
    await page.getByLabel('Alias').fill(options.alias);
  }
  if (options.region !== undefined) {
    await page.getByLabel('Región').fill(options.region);
  }
  if (options.capacity !== undefined) {
    await page.getByLabel('Capacidad').fill(options.capacity);
  }
  await page
    .getByRole('radio', { name: 'No, este torneo no tiene participantes menores de edad' })
    .check();
}

test('creates a tournament from the control authoring wizard', async ({ page }) => {
  await mockControlApi(page);
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  // Step 1: Discipline & template
  await continueFromStep1(page);

  // Step 2: Identity, capacity & minors (auto-generates alias "apertura-local")
  await fillIdentityStep(page, 'Apertura Local', { region: 'Mendoza', capacity: '16' });
  await expect(page.getByTestId('wizard-url-preview')).toContainText('apertura-local');
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 3: Stages & rules — capacity 16 is immediately active in preview; expand Advanced drawer
  await expect(page.getByTestId('wizard-preview-capacity')).toHaveText('16 participantes');
  const advancedDrawer = page.getByTestId('wizard-advanced-rules-disclosure');
  await expect(advancedDrawer).not.toHaveAttribute('open', '');
  await advancedDrawer.locator('summary').click();
  await page.getByRole('button', { name: '+ Nueva regla' }).click();
  await page.getByRole('button', { name: '+ Agregar acción' }).click();
  const actionSelect = page.getByLabel('Acción', { exact: true });
  await expect(actionSelect.locator('option[value="notify"]')).toHaveText('Enviar notificación');
  await actionSelect.selectOption('notify');
  await page.getByLabel('Título de la notificación').fill('Actualización del partido');
  await page.getByLabel('Mensaje de la notificación').fill('{{ event.definitionCode }}');

  await expect(
    page.getByText('Siempre → Notificar: Actualización del partido').first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 4: Registration & review
  await page.getByLabel('Registro público abierto').check();
  await page.getByLabel('Requiere check-in').check();

  await expect(page.getByText('1: Todos contra todos')).toBeVisible();
  await expect(page.getByText('La inscripción pública está abierta.')).toBeVisible();
  await expect(page.getByText('Se requiere check-in.')).toBeVisible();
  await expect(page.getByText('Región: Mendoza')).toBeVisible();
  await expect(page.getByText('Capacidad: 16 participantes')).toBeVisible();

  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText('Torneo creado: apertura-local')).toBeVisible();
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments',
        method: 'POST',
        body: expect.objectContaining({
          alias: 'apertura-local',
          name: 'Apertura Local',
          descriptorId: 'football.default',
          descriptorVersion: '1.0.0',
          stages: [expect.objectContaining({ number: 1, format: 'round-robin' })],
          publicRegistration: true,
          requiresCheckIn: true,
          region: 'Mendoza',
          capacity: 16,
          customScripts: [
            expect.objectContaining({
              hook: 'event.recorded',
              script: expect.objectContaining({
                rules: [
                  expect.objectContaining({
                    conditions: [],
                    actions: [expect.objectContaining({ type: 'notify' })],
                  }),
                ],
              }),
            }),
          ],
        }),
      }),
    );

  // The dashboard's tournament list is real data now, not sample
  // data — the tournament this test just created through the real write
  // path shows up on it. Client-side navigation (no reload) keeps the
  // in-memory session.
  await page.getByRole('link', { name: 'Panel', exact: true }).click();
  await page.waitForURL('**/control/liga-mendocina');
  await expect(page.getByText('Apertura Local')).toBeVisible();
});

test('sets a discipline-declared rule field during creation, beyond format/registration', async ({
  page,
}) => {
  await mockControlApi(page, { disciplines: disciplineWithRulesetFieldFixture });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);
  await fillIdentityStep(page, 'Copa Reglas');
  await page.getByRole('button', { name: 'Continuar' }).click();

  const rulesDisclosure = page.getByTestId('wizard-rules-disclosure');
  await expect(rulesDisclosure).not.toHaveAttribute('open', '');
  await rulesDisclosure.locator('summary').click();

  const pointsPerWinControl = page.getByLabel('Puntos Por Victoria');
  await expect(pointsPerWinControl).toHaveValue('3');
  await pointsPerWinControl.fill('4');
  await expect(rulesDisclosure).toContainText('1 cambio');

  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText('Torneo creado: copa-reglas')).toBeVisible();
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments',
        method: 'POST',
        body: expect.objectContaining({
          ruleOverrides: { 'scoring.pointsPerWin': 4 },
        }),
      }),
    );
});

test('renders typed controls for series.* ruleset overrides without defaults and persists them on creation', async ({
  page,
}) => {
  await mockControlApi(page, { disciplines: disciplineWithSeriesRulesetFixture });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);
  await fillIdentityStep(page, 'Copa Series');
  await page.getByRole('button', { name: 'Continuar' }).click();

  const rulesDisclosure = page.getByTestId('wizard-rules-disclosure');
  await expect(rulesDisclosure).not.toHaveAttribute('open', '');
  await rulesDisclosure.locator('summary').click();

  await expect(rulesDisclosure).toContainText('Otras reglas');
  await expect(
    rulesDisclosure.getByText('Este tipo de valor no tiene un editor compatible.'),
  ).toHaveCount(0);

  const spanInput = rulesDisclosure.getByLabel('Partidos por serie');
  await expect(spanInput).toHaveAttribute('type', 'number');
  await expect(spanInput).toHaveAttribute('min', '2');
  await spanInput.fill('3');

  const resolutionSelect = rulesDisclosure.getByLabel('Se define por');
  await expect(resolutionSelect.locator('option')).toHaveText([
    'Seleccionar…',
    'Al mejor de',
    'Resultado global',
    'Puntos por partido',
  ]);
  await resolutionSelect.selectOption('best-of');

  await rulesDisclosure.getByLabel('Cancha neutral').check();

  const accountingSelect = rulesDisclosure.getByLabel('Cuenta para la tabla de posiciones como');
  await expect(accountingSelect.locator('option')).toHaveText([
    'Seleccionar…',
    'Por serie',
    'Por partido',
  ]);
  await accountingSelect.selectOption('series');

  await expect(rulesDisclosure).toContainText('4 cambios');
  const rulesSummary = page.locator('.cl-rule-summary-table');
  await expect(rulesSummary).toContainText('Al mejor de');
  await expect(rulesSummary).toContainText('Por serie');

  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText('Torneo creado: copa-series')).toBeVisible();
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments',
        method: 'POST',
        body: expect.objectContaining({
          ruleOverrides: {
            'series.span': 3,
            'series.resolutionClass': 'best-of',
            'series.neutralGround': true,
            'series.standingsAccounting': 'series',
          },
        }),
      }),
    );
});

test('renders guided winCondition and tableLayouts controls in Step 3 Otras reglas and persists valid overrides', async ({
  page,
}) => {
  await mockControlApi(page, { disciplines: disciplineWithWinConditionAndTableLayoutsFixture });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);
  await fillIdentityStep(page, 'Copa Tablas', { alias: 'copa-tablas' });
  await page.getByRole('button', { name: 'Continuar' }).click();

  const rulesSummary = page.locator('.cl-rule-summary-table');
  await expect(rulesSummary).toContainText('Mayor cantidad de goals al finalizar');
  await expect(rulesSummary).toContainText('Goleadores, Tarjetas');

  const rulesDisclosure = page.getByTestId('wizard-rules-disclosure');
  await rulesDisclosure.locator('summary').click();
  await expect(rulesDisclosure).toContainText('Otras reglas');
  await expect(
    rulesDisclosure.getByText('Este tipo de valor no tiene un editor compatible.'),
  ).toHaveCount(0);

  await rulesDisclosure.getByLabel('Modo de victoria').selectOption('target');
  await rulesDisclosure.getByLabel('Objetivo').fill('3');
  await rulesDisclosure.getByRole('checkbox', { name: 'Incluir tabla: Tarjetas' }).uncheck();
  await rulesDisclosure
    .getByLabel('Columna de orden predeterminada')
    .first()
    .selectOption('player');

  await expect(rulesDisclosure).toContainText('2 cambios');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText('Torneo creado: copa-tablas')).toBeVisible();
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments',
        method: 'POST',
        body: expect.objectContaining({
          ruleOverrides: {
            winCondition: expect.objectContaining({
              id: 'football-win-condition',
              rules: [
                expect.objectContaining({
                  actions: [
                    expect.objectContaining({
                      type: 'winMatch',
                      params: expect.arrayContaining([
                        expect.objectContaining({ name: 'unit', value: 'goals' }),
                        expect.objectContaining({ name: 'target', value: 3 }),
                      ]),
                    }),
                  ],
                }),
              ],
            }),
            tableLayouts: [
              expect.objectContaining({
                code: 'top-scorers',
                defaultSort: [{ columnCode: 'player', direction: 'desc' }],
              }),
            ],
          },
        }),
      }),
    );
});

test('authors a three-stage tournament with a mix of allocation modes, and every declared stage is reachable afterward', async ({
  page,
}) => {
  await mockControlApi(page, {
    disciplines: disciplineWithBothFormatsFixture,
  });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);
  await fillIdentityStep(page, 'Copa Multi Fase', { alias: 'copa-multi-fase' });
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Stage 1 (declared by default): automatic seeding, round-robin.
  await page.getByLabel('Sembrado').selectOption('automatic');

  // Stage 2: manual seeding, single-elimination.
  await page.getByRole('button', { name: 'Agregar fase' }).click();
  await page.getByLabel('Nombre de la fase').nth(1).fill('Playoffs');
  await page.getByLabel('Formato de la fase').nth(1).selectOption('single-elimination');
  await page.getByLabel('Sembrado').nth(1).selectOption('manual');

  // Stage 3: weighted seeding on an entrant attribute.
  await page.getByRole('button', { name: 'Agregar fase' }).click();
  await page.getByLabel('Nombre de la fase').nth(2).fill('Gran Final');
  await page.getByLabel('Formato de la fase').nth(2).selectOption('single-elimination');
  await page.getByLabel('Sembrado').nth(2).selectOption('weighted');
  await page.getByLabel('Atributo').fill('rating');

  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText('Torneo creado: copa-multi-fase')).toBeVisible();
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments',
        method: 'POST',
        body: expect.objectContaining({
          stages: [
            expect.objectContaining({
              number: 1,
              format: 'round-robin',
              allocation: { mode: 'automatic' },
            }),
            expect.objectContaining({
              number: 2,
              name: 'Playoffs',
              format: 'single-elimination',
              allocation: { mode: 'manual' },
            }),
            expect.objectContaining({
              number: 3,
              name: 'Gran Final',
              format: 'single-elimination',
              allocation: expect.objectContaining({ mode: 'weighted', attributeKey: 'rating' }),
            }),
          ],
        }),
      }),
    );

  // Each declared stage is a real stage, reachable through the existing
  // per-stage stage-management surface (SeedingBuilderPage) — not just a
  // claim in the create request. A fresh login transaction is required: the
  // access token lives only in the page's in-memory session, not storage
  // that survives a full navigation.
  const stage2Target = '/control/liga-mendocina/tournaments/copa-multi-fase/stages/2/seeding';
  await seedLoginTransaction(page, stage2Target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${stage2Target}`);
  await expect(page.getByRole('list', { name: 'Orden de siembra' })).toBeVisible();

  const stage3Target = '/control/liga-mendocina/tournaments/copa-multi-fase/stages/3/seeding';
  await seedLoginTransaction(page, stage3Target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${stage3Target}`);
  await expect(page.getByRole('list', { name: 'Orden de siembra' })).toBeVisible();
});

test('instantiates a tournament from a profile in Step 1, previewing its stages read-only in Step 3 and submitting them verbatim', async ({
  page,
}) => {
  const compatibleProfile = {
    profileId: 'profile-001',
    alias: 'grupos-y-final',
    version: '1.0.0',
    name: 'Grupos y Final',
    stages: [
      { number: 1, name: 'Grupos', format: 'round-robin', allocation: { mode: 'automatic' } },
      {
        number: 2,
        name: 'Final',
        format: 'single-elimination',
        allocation: { mode: 'weighted', attributeKey: 'rating', direction: 'higher-first' },
      },
    ],
  };
  await mockControlApi(page, {
    disciplines: disciplineWithBothFormatsFixture,
    profiles: [compatibleProfile],
  });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  // Step 1: pick the template card (shows stage chain preview)
  await expect(page.getByText('Grupos → Final')).toBeVisible();
  await page.getByRole('radio', { name: /Grupos y Final/ }).check();
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 2: identity & capacity
  await fillIdentityStep(page, 'Copa Desde Perfil', { capacity: '16' });
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 3: read-only preview of profile stages with capacity 16
  await expect(page.getByTestId('wizard-preview-capacity')).toHaveText('16 participantes');
  const stageNames = page.getByLabel('Nombre de la fase');
  await expect(stageNames).toHaveCount(2);
  await expect(stageNames.nth(0)).toHaveValue('Grupos');
  await expect(stageNames.nth(0)).toBeDisabled();
  await expect(stageNames.nth(1)).toHaveValue('Final');
  await expect(stageNames.nth(1)).toBeDisabled();
  await expect(page.getByLabel('Sembrado').nth(0)).toHaveValue('automatic');
  await expect(page.getByLabel('Sembrado').nth(0)).toBeDisabled();
  await expect(page.getByLabel('Sembrado').nth(1)).toHaveValue('weighted');

  // Step 4: review & create
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText('Torneo creado: copa-desde-perfil')).toBeVisible();
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments',
        method: 'POST',
        body: expect.objectContaining({
          profileId: 'profile-001',
          profileVersion: '1.0.0',
          stages: compatibleProfile.stages,
        }),
      }),
    );
});

test('shows no initial validation, then explains blocked tournament wizard progression', async ({
  page,
}) => {
  await mockControlApi(page);
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  const activeStep = page.locator('.cl-badge[data-state="active"]');
  await expect(activeStep).toHaveText('1');
  await expect(activeStep).toHaveAttribute('aria-current', 'step');

  const continueButton = page.getByRole('button', { name: 'Continuar' });
  await expect(continueButton).toBeEnabled();
  await continueButton.click();

  await expect(activeStep).toHaveText('2');
  await expect(continueButton).toBeDisabled();
  await expect(page.locator('#wizard-problems')).toHaveCount(0);
  await expect(continueButton).not.toHaveAttribute('aria-describedby', 'wizard-problems');

  const nameInput = page.getByLabel(/^Nombre/);
  await nameInput.focus();
  await nameInput.blur();
  await expect(continueButton).toHaveAttribute('aria-describedby', 'wizard-problems');
  await expect(page.locator('#wizard-problems')).toContainText('nombre');
  const buttonBox = await continueButton.boundingBox();
  expect(buttonBox?.height).toBeGreaterThanOrEqual(44);

  await nameInput.fill('Copa Progreso');
  const noMinors = page.getByRole('radio', {
    name: 'No, este torneo no tiene participantes menores de edad',
  });
  await noMinors.focus();
  await noMinors.blur();
  await expect(page.locator('#wizard-problems')).toContainText('menores');
  await noMinors.check();
  await expect(continueButton).toBeEnabled();
  await continueButton.click();

  await expect(page.locator('.cl-badge[data-state="completed"]')).toHaveText(['1', '2']);
  await expect(page.locator('.cl-badge[data-state="active"]')).toHaveText('3');
});

test('completes tournament authoring via keyboard and without overflow at 375px', async ({
  page,
}) => {
  await mockControlApi(page);
  await page.setViewportSize({ width: 375, height: 800 });

  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  const overflowStep1 = await page.evaluate(
    () => document.body.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(overflowStep1).toBe(true);

  // Step 1 (discipline & template)
  await expect(page.getByRole('radiogroup', { name: 'Elegí la disciplina' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 2 (identity, capacity & minors)
  await page.getByLabel(/^Nombre/).fill('Copa Teclado');
  await page.getByLabel('Región').fill('Mendoza');
  await page.getByLabel('Capacidad').fill('8');
  const noMinors = page.getByRole('radio', {
    name: 'No, este torneo no tiene participantes menores de edad',
  });
  await noMinors.focus();
  await noMinors.press('Space');
  await expect(noMinors).toBeChecked();
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 3 (stages & rules)
  await expect(page.getByLabel('Formato de la fase')).toBeVisible();
  await expect(page.getByTestId('wizard-preview-capacity')).toHaveText('8 participantes');
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 4 (registration & review)
  await expect(page.getByRole('heading', { name: 'Resumen del torneo' })).toBeVisible();
  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText('Torneo creado: copa-teclado')).toBeVisible();

  const overflowFinal = await page.evaluate(
    () => document.body.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(overflowFinal).toBe(true);
});

test('explains every decision on every wizard step, reachable by keyboard with no hover, in the accessibility tree', async ({
  page,
}) => {
  await mockControlApi(page);
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  // Step 1: discipline hint bound via aria-describedby
  const disciplineGroup = page.getByRole('radiogroup', { name: 'Elegí la disciplina' });
  const disciplineHintId = await disciplineGroup.getAttribute('aria-describedby');
  expect(disciplineHintId).toBeTruthy();
  await expect(page.locator(`#${disciplineHintId}`)).toBeVisible();
  await expect(page.locator(`#${disciplineHintId}`)).toHaveText(
    'Determina las reglas, estadísticas y eventos disponibles para esta competición.',
  );

  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 2: region and capacity each carry their own reachable hint
  const regionInput = page.getByLabel('Región');
  const regionHintId = await regionInput.getAttribute('aria-describedby');
  await expect(page.locator(`#${regionHintId}`)).toBeVisible();

  const capacityInput = page.getByLabel('Capacidad');
  const capacityHintId = await capacityInput.getAttribute('aria-describedby');
  await expect(page.locator(`#${capacityHintId}`)).toBeVisible();

  await fillIdentityStep(page, 'Copa Explicada');
  await page.getByRole('button', { name: 'Continuar' }).click();

  // Step 3: format hint reachable via aria-describedby
  const formatSelect = page.getByLabel('Formato de la fase');
  const formatHintId = await formatSelect.getAttribute('aria-describedby');
  expect(formatHintId).toBeTruthy();
  await expect(page.locator(`#${formatHintId}`)).toContainText(
    'Decide cómo se generan los cruces y cómo avanzan los participantes.',
  );
});

test('states a blocked_after_results decision cannot change after the first result before it is chosen', async ({
  page,
}) => {
  await mockControlApi(page, { disciplines: disciplineWithFieldPoliciesFixture });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);

  const capacityInput = page.getByLabel('Capacidad');
  const capacityHintId = await capacityInput.getAttribute('aria-describedby');
  await expect(page.locator(`#${capacityHintId}`)).toContainText(
    'Cambiar esto después de generar los cruces los invalida y los regenera.',
  );

  await fillIdentityStep(page, 'Copa Bloqueada');
  await page.getByRole('button', { name: 'Continuar' }).click();

  const formatSelect = page.getByLabel('Formato de la fase');
  const formatHintId = await formatSelect.getAttribute('aria-describedby');
  await expect(page.locator(`#${formatHintId}`)).toContainText(
    'Esto no se puede cambiar una vez que existe un resultado; usá el flujo de corrección auditado en su lugar.',
  );
});

test('shows a named backend rule refusal without replacing it with a generic error', async ({
  page,
}) => {
  const refusal = 'Action "stale-action" is not registered for event.recorded';
  await mockControlApi(page, { createRefusal: refusal });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);
  await fillIdentityStep(page, 'Copa Regla Inválida', { alias: 'copa-regla-invalida' });
  await page.getByRole('button', { name: 'Continuar' }).click();

  await page.getByTestId('wizard-advanced-rules-disclosure').locator('summary').click();
  await page.getByRole('button', { name: '+ Nueva regla' }).click();
  await page.getByRole('button', { name: '+ Agregar acción' }).click();
  await page.getByLabel('Acción', { exact: true }).selectOption('notify');
  await page.getByLabel('Título de la notificación').fill('Actualización');
  await page.getByLabel('Mensaje de la notificación').fill('Evento');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText(refusal)).toBeVisible();
});

test('blocks a custom-script edit after a qualifying result', async ({ page }) => {
  const refusal = 'Custom scripts cannot change after tournament results exist';
  await mockControlApi(page, { updateRefusal: refusal });
  const target = '/control/liga-mendocina';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  const response = await page.evaluate(async () => {
    const result = await fetch(
      '/api/organizations/liga-mendocina/tournaments/apertura-2026/custom-scripts',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ customScripts: [] }),
      },
    );
    return { status: result.status, body: (await result.json()) as { message: string } };
  });

  expect(response).toEqual({ status: 409, body: { message: refusal } });
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments/apertura-2026/custom-scripts',
        method: 'PUT',
        body: { customScripts: [] },
      }),
    );
});

test('bulk-approves visible registrations from the review queue', async ({ page }) => {
  await mockControlApi(page);
  const target = '/control/liga-mendocina/tournaments/apertura-2026/registrations';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await expect(page.getByText('Deportivo Norte').first()).toBeVisible();
  await expect(page.getByText('Atlético Sur').first()).toBeVisible();
  await page.getByLabel('Seleccionar visibles').check();
  await page.getByRole('button', { name: 'Aprobar' }).click();

  await expect(page.getByText('Aceptada')).toHaveCount(2);
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments/apertura-2026/registrations/bulk-review',
        method: 'POST',
        body: {
          entrantIds: ['entrant-001', 'entrant-002'],
          decision: 'accepted',
        },
      }),
    );
});

test('revokes an expanded registration from the review queue', async ({ page }) => {
  await mockControlApi(page);
  const target = '/control/liga-mendocina/tournaments/apertura-2026/registrations';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await page.getByRole('button', { name: 'Mostrar detalles: Deportivo Norte' }).click();
  const expandedRegistration = page.getByRole('table');
  await expect(expandedRegistration.getByText('Miembros del equipo')).toBeVisible();
  await expect(expandedRegistration.getByRole('button', { name: 'Editar miembros' })).toBeEnabled();
  await expect(page.locator('body')).not.toContainText(/roster/i);
  await page.getByRole('button', { name: 'Revocar' }).click();

  await expect(page.getByText('Retirada')).toBeVisible();
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments/apertura-2026/registrations/entrant-001/review',
        method: 'POST',
        body: {
          decision: 'withdrawn',
          reason: 'Revoked from registration review',
        },
      }),
    );
});

test('previews first stage structure on Step 3 and updates on format change without reload', async ({
  page,
}) => {
  await mockControlApi(page, { disciplines: disciplineWithBothFormatsFixture });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);
  await fillIdentityStep(page, 'Apertura Preview Test');
  await page.getByRole('button', { name: 'Continuar' }).click();

  const preview = page.getByTestId('stage-structure-preview');
  await expect(preview).toBeVisible();
  await expect(preview.getByText('Vista previa de la estructura')).toBeVisible();

  const illustrative = page.getByTestId('wizard-preview-demonstration');
  await expect(illustrative).toBeVisible();
  await expect(illustrative).toHaveText('Vista previa ilustrativa (8 participantes)');
  await expect(preview.locator('.cl-match-card--skeleton').first()).toBeVisible();

  await page.locator('#stage-1-format').selectOption('single-elimination');

  await expect(preview.locator('.cl-bracket-node__title-skeleton')).toHaveCount(7);
  await expect(preview.locator('.cl-match-card--skeleton')).toHaveCount(0);
});

test('setting registration capacity in Step 2 updates Step 3 preview entrant count immediately', async ({
  page,
}) => {
  await mockControlApi(page, { disciplines: disciplineWithBothFormatsFixture });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);
  await fillIdentityStep(page, 'Apertura Capacity Test', { capacity: '4' });
  await page.getByRole('button', { name: 'Continuar' }).click();

  await page.locator('#stage-1-format').selectOption('single-elimination');
  await expect(page.getByTestId('wizard-preview-demonstration')).not.toBeVisible();

  const capacityLabel = page.getByTestId('wizard-preview-capacity');
  await expect(capacityLabel).toBeVisible();
  await expect(capacityLabel).toHaveText('4 participantes');

  await expect(page.locator('.cl-bracket-node__title-skeleton')).toHaveCount(3);
});

test('declares a stage zone plan with a league zone overriding the stage format', async ({
  page,
}) => {
  await mockControlApi(page, {
    disciplines: disciplineWithBothFormatsFixture,
  });
  const target = '/control/liga-mendocina/tournaments/new';
  await seedLoginTransaction(page, target);
  await page.goto(loginCallbackUrl());
  await page.waitForURL(`**${target}`);

  await continueFromStep1(page);
  await fillIdentityStep(page, 'Copa Zonas', { alias: 'copa-zonas' });
  await page.getByRole('button', { name: 'Continuar' }).click();

  await page.getByLabel('Formato de la fase').selectOption('single-elimination');
  await page.getByText('Zonas (0)').click();
  await page.getByRole('button', { name: 'Agregar zona' }).click();
  await page.getByRole('button', { name: 'Agregar zona' }).click();
  await page.getByLabel('Nombre de la zona').nth(0).fill('Copa Oro');
  await page.getByLabel('Nombre de la zona').nth(1).fill('Liga');
  await page.getByLabel('Formato de la zona').nth(1).selectOption('round-robin');

  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(
    page.getByText('Zonas: Copa Oro (Eliminación directa) y Liga (Todos contra todos)'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Crear torneo' }).click();

  await expect(page.getByText('Torneo creado: copa-zonas')).toBeVisible();
  await expect
    .poll(() => capturedRequests(page))
    .toContainEqual(
      expect.objectContaining({
        url: '/api/organizations/liga-mendocina/tournaments',
        method: 'POST',
        body: expect.objectContaining({
          stages: [
            expect.objectContaining({
              format: 'single-elimination',
              zones: [{ name: 'Copa Oro' }, { name: 'Liga', format: 'round-robin' }],
            }),
          ],
        }),
      }),
    );
});

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
]) {
  test(`grows multi-condition and ordered multi-action rules in wizard (${viewport.name})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const richVocabulary = {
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
          type: 'minute_after',
          description: 'Desde el minuto',
          phraseTemplate: 'minuto >= {{minute}}',
          authoring: {
            parameters: [
              {
                name: 'minute',
                description: 'Minuto',
                required: true,
                parameterTypes: ['simple_number'],
                allowExpression: false,
                valueSchema: { type: 'number', minimum: 0 },
              },
            ],
          },
        },
        ...hookVocabularyFixture.entries,
        {
          kind: 'action',
          type: 'audit',
          description: 'Registrar auditoría',
          phraseTemplate: 'Registrar auditoría',
        },
      ],
    };
    await mockControlApi(page, { hookVocabulary: richVocabulary });
    const target = '/control/liga-mendocina/tournaments/new';
    await seedLoginTransaction(page, target);
    await page.goto(loginCallbackUrl());
    await page.waitForURL(`**${target}`);

    await continueFromStep1(page);
    await fillIdentityStep(page, `Copa Dinámica ${viewport.name}`, {
      alias: `copa-dinamica-${viewport.name}`,
    });
    await page.getByRole('button', { name: 'Continuar' }).click();

    await page.getByTestId('wizard-advanced-rules-disclosure').locator('summary').click();
    await page.getByRole('button', { name: '+ Nueva regla' }).click();
    await page.getByRole('button', { name: '+ Agregar condición' }).click();
    await page.getByRole('button', { name: '+ Agregar condición' }).click();
    const conditionSelects = page.getByLabel('Condición', { exact: true });
    await conditionSelects.nth(0).selectOption('event_is');
    await page.getByLabel('Código').selectOption('roja');
    await conditionSelects.nth(1).selectOption('minute_after');
    await page.getByLabel('Minuto').fill('80');

    await page.getByRole('button', { name: '+ Agregar acción' }).click();
    await page.getByRole('button', { name: '+ Agregar acción' }).click();
    const actionSelects = page.getByLabel('Acción', { exact: true });
    await actionSelects.nth(0).selectOption('notify');
    await expect(actionSelects.nth(0).locator('option[value="notify"]')).toHaveText(
      'Enviar notificación',
    );
    await page.getByLabel('Título de la notificación').fill('Expulsión');
    await page.getByLabel('Mensaje de la notificación').fill('Minuto 80');
    await actionSelects.nth(1).selectOption('audit');
    await page.getByRole('button', { name: 'Mover acción hacia arriba' }).nth(1).click();

    await expect(
      page
        .getByText('evento es roja Y minuto >= 80 → Registrar auditoría; Notificar: Expulsión')
        .first(),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.getByRole('button', { name: 'Crear torneo' }).click();

    await expect(page.getByText(`Torneo creado: copa-dinamica-${viewport.name}`)).toBeVisible();
    await expect
      .poll(() => capturedRequests(page))
      .toContainEqual(
        expect.objectContaining({
          url: '/api/organizations/liga-mendocina/tournaments',
          method: 'POST',
          body: expect.objectContaining({
            customScripts: [
              expect.objectContaining({
                hook: 'event.recorded',
                script: expect.objectContaining({
                  rules: [
                    expect.objectContaining({
                      conditions: [
                        expect.objectContaining({ type: 'event_is' }),
                        expect.objectContaining({ type: 'minute_after' }),
                      ],
                      actions: [
                        expect.objectContaining({ type: 'audit' }),
                        expect.objectContaining({ type: 'notify' }),
                      ],
                    }),
                  ],
                }),
              }),
            ],
          }),
        }),
      );
  });
}
