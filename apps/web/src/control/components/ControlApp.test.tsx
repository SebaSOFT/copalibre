import { jest } from '@jest/globals';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ControlApp } from './ControlApp.js';
import { navigateControl } from '../lib/control-navigation.js';
import { controlSession } from '../session/session-store.js';
import { DEFAULT_RETURN_TO, TRANSACTION_KEY, type OidcTransaction } from '../session/oidc-login.js';

function at(path: string): void {
  window.history.replaceState({}, '', path);
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
}

const SESSION_BODY = {
  subject: 'p-1',
  scopes: ['copalibre.control'],
  expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
  method: 'oidc',
};

/** An operator signed in on this page load: metadata already in memory. */
function signIn(scopes: readonly string[] = ['copalibre.control']): void {
  controlSession.write({
    subject: 'p-1',
    scopes,
    expiresAtMs: Date.now() + 60_000,
    method: 'native',
  });
}

function transaction(overrides: Partial<OidcTransaction> = {}): OidcTransaction {
  return {
    state: 'state-123',
    verifier: 'verifier-abc',
    redirectUri: 'http://localhost/control/callback',
    tokenEndpoint: 'https://identity.example/token',
    clientId: 'copalibre-control',
    returnTo: '/control/liga-mendocina',
    ...overrides,
  };
}

describe('ControlApp', () => {
  let originalFetch: typeof fetch;

  beforeEach(() => {
    // Dashboard's device-heartbeat panel, seeding, and standings
    // all fetch on mount; a URL-routed stub keeps every screen from crashing
    // on a response shape it didn't ask for, matching control.test.tsx's own
    // fetch-stub pattern for the screens that only need `[]`.
    originalFetch = globalThis.fetch;
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: RequestInfo | URL) => {
        const url = String(input);
        if (String(input) === '/api/auth/session') return json(SESSION_BODY);
        if (url === 'https://identity.example/token') {
          return json({ access_token: 'fresh-access-token', expires_in: 3600 });
        }
        if (url.endsWith('/tournaments/apertura-2026/stages')) {
          return json([
            {
              stageId: 'stage-1',
              seasonId: 'season-1',
              number: 1,
              name: 'Fase de grupos',
              format: 'round-robin',
              seeded: false,
            },
          ]);
        }
        if (url.includes('/seeding')) {
          return json({
            stageId: 'stage-1',
            format: 'single-elimination',
            seeds: [],
            zones: [],
            hasRecordedResults: false,
          });
        }
        if (url.includes('/configuration')) {
          return json({ overrides: {} });
        }
        if (url.includes('/standings')) {
          return json({
            stageId: 'stage-1',
            projectionVersion: 1,
            fullyResolved: false,
            rows: [],
            trace: [],
          });
        }
        if (url.endsWith('/tables')) {
          return json({
            layouts: [
              {
                code: 'group-standings-default',
                target: 'group-phase',
                label: 'Group Standings',
                entityGranularity: 'team',
              },
            ],
          });
        }
        if (url.includes('/tables/')) {
          return json({
            layoutCode: 'group-standings-default',
            target: 'group-phase',
            label: 'Group Standings',
            columns: [],
            defaultSort: [],
            rows: [],
            projectionVersion: 1,
          });
        }
        if (url.includes('/internal-matches-view')) {
          return json({ matches: [] });
        }
        if (url.includes('/completion')) {
          return json({
            totalMatches: 0,
            resolvedMatches: 0,
            finalizedMatches: 0,
            forfeitedMatches: 0,
            liveMatches: 0,
            scheduledMatches: 0,
            stages: [],
          });
        }
        if (url.endsWith('/tournaments/apertura-2026/settings')) {
          return json({ name: 'Apertura 2026', region: 'Cuyo', capacity: 16 });
        }
        if (url.endsWith('/tournaments/apertura-2026/ruleset-overrides')) {
          return json({ overrides: { 'scoring.pointsPerWin': 3 } });
        }
        return json([]);
      },
    });
    // Every screen except `callback` redirects to login with no session —
    // these tests render as an authenticated operator.
    signIn();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'fetch', { configurable: true, value: originalFetch });
    at('/control/liga-mendocina');
    controlSession.clear();
  });

  it.each([
    ['/control/liga-mendocina', 'Dashboard — liga-mendocina', 'Panel'],
    ['/control/liga-mendocina/roles', 'Roles and permissions - liga-mendocina', 'Rol'],
    ['/control/liga-mendocina/tournaments/new', 'Create tournament — liga-mendocina', 'torneo'],
    [
      '/control/liga-mendocina/tournaments/apertura-2026',
      'Stages — apertura-2026',
      'Apertura 2026',
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1',
      'Stage 1 — apertura-2026',
      'Apertura 2026',
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/registrations',
      'Registrations — apertura-2026',
      'Inscripciones',
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/reports',
      'Reports and disputes — apertura-2026',
      'reporte',
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/matches-view',
      'Matches — apertura-2026',
      'Partidos',
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/settings',
      'Tournament settings — apertura-2026',
      'Configuración del torneo',
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/ruleset',
      'Tournament ruleset — apertura-2026',
      'scoring.pointsPerWin',
    ],
    ['/control/liga-mendocina/clubs', 'Clubs — liga-mendocina', 'club'],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/zones',
      'Zones and groups — apertura-2026',
      'Zona',
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/seeding',
      'Seeding — apertura-2026',
      'Sembrado',
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/standings',
      'Standings — apertura-2026',
      'Posiciones',
    ],
    ['/control/login', 'Iniciar sesión — CopaLibre', 'Iniciá sesión para operar'],
    ['/control/forgot-password', 'Recuperar contraseña — CopaLibre', 'Recuperar contraseña'],
    [
      '/control/reset-password',
      'Restablecer contraseña — CopaLibre',
      'El enlace de recuperación no es válido',
    ],
    [
      '/control/liga-mendocina/preferences',
      'Personal preferences — CopaLibre',
      'Preferencias personales',
    ],
    ['/control/liga-mendocina/tournaments', 'Tournaments — liga-mendocina', 'Torneo'],
    ['/control/liga-mendocina/live', 'Live console — liga-mendocina', 'Consola'],
    ['/control/liga-mendocina/organization', 'Organization — liga-mendocina', 'Organización'],
    ['/control/liga-mendocina/analytics', 'Analytics — liga-mendocina', 'Analítica'],
  ])('renders the right screen and title for %s', async (path, title, content) => {
    at(path);
    render(<ControlApp />);

    await waitFor(() => expect(document.title).toBe(title));
    expect(screen.getAllByText(content, { exact: false }).length).toBeGreaterThan(0);
  });

  it('renders a not-found state for an unmatched path', () => {
    at('/control/liga-mendocina/nonexistent-screen');
    render(<ControlApp />);

    expect(screen.getByText('Pantalla no encontrada')).toBeDefined();
  });

  it('logs the safe strict-stateless fallback when runtime config is missing', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: RequestInfo | URL) =>
        String(input) === '/runtime-config.json' ? new Response('', { status: 404 }) : json([]),
    });
    at('/control/liga-mendocina');
    render(<ControlApp />);

    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        'CopaLibre runtime config unavailable; using strict-stateless sessions.',
      ),
    );
    warn.mockRestore();
  });

  it('renders global platform administration for a super-admin session', async () => {
    signIn(['copalibre.control', 'copalibre.super-admin']);
    at('/control/platform');
    render(<ControlApp />);

    await waitFor(() => expect(document.title).toBe('Platform administration — CopaLibre'));
    expect(screen.getByRole('heading', { name: 'Administración de plataforma' })).toBeDefined();
  });

  it('does not render platform administration without the super-admin scope', () => {
    at('/control/platform');
    render(<ControlApp />);

    expect(screen.queryByRole('heading', { name: 'Administración de plataforma' })).toBeNull();
  });

  it('re-renders the matching screen after client-side navigation, without a page reload', async () => {
    at('/control/liga-mendocina');
    render(<ControlApp />);
    await waitFor(() => expect(document.title).toBe('Dashboard — liga-mendocina'));

    act(() => {
      navigateControl('/control/liga-mendocina/roles');
    });

    await waitFor(() => expect(document.title).toBe('Roles and permissions - liga-mendocina'));
    expect(window.location.pathname).toBe('/control/liga-mendocina/roles');
  });

  it('re-renders after browser back/forward (popstate)', async () => {
    at('/control/liga-mendocina');
    render(<ControlApp />);
    await waitFor(() => expect(document.title).toBe('Dashboard — liga-mendocina'));

    act(() => {
      navigateControl('/control/liga-mendocina/roles');
    });
    await waitFor(() => expect(document.title).toBe('Roles and permissions - liga-mendocina'));

    act(() => {
      window.history.pushState({}, '', '/control/liga-mendocina');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    await waitFor(() => expect(document.title).toBe('Dashboard — liga-mendocina'));
  });
});

describe('ControlApp session guard and callback', () => {
  let originalFetch: typeof fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: RequestInfo | URL) => {
        if (String(input) === '/api/auth/session') return json(SESSION_BODY);
        if (String(input) === 'https://identity.example/token') {
          return json({ access_token: 'fresh-access-token', expires_in: 3600 });
        }
        return json([]);
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'fetch', { configurable: true, value: originalFetch });
    sessionStorage.clear();
    controlSession.clear();
    at('/control/liga-mendocina');
  });

  // jsdom's `Location.assign` isn't mockable (non-configurable), so the
  // guard's redirect target is covered directly by `loginRedirectUrl`'s own
  // tests (control-navigation.test.ts); what's verified here is the guard's
  // *rendering* decision — a protected screen never shows its content with
  // no session.
  it('does not render a protected screen with no session', () => {
    controlSession.clear();
    at('/control/liga-mendocina/roles');

    render(<ControlApp />);

    expect(screen.queryByText('Rol')).toBeNull();
  });

  // The auth-redirect guard effect skips public routes entirely — an
  // anonymous visitor reaching /login must see it, not get redirected back
  // to itself.
  it('renders a public route with no session, without redirecting', () => {
    controlSession.clear();
    at('/control/login');

    render(<ControlApp />);

    expect(screen.getByText('Iniciá sesión para operar', { exact: false })).toBeDefined();
  });

  it('renders normally when a valid session exists', async () => {
    signIn();
    at('/control/liga-mendocina');

    render(<ControlApp />);

    await waitFor(() => expect(document.title).toBe('Dashboard — liga-mendocina'));
    // The nav entry specifically: the dashboard's tournament section now carries
    // a heading of the same word, so an unscoped text query matches both.
    expect(screen.queryAllByRole('link', { name: 'Panel' })).not.toHaveLength(0);
  });

  it('restores the session from the API after a reload and renders the screen', async () => {
    const requested: string[] = [];
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: RequestInfo | URL) => {
        requested.push(String(input));
        if (String(input) === '/api/auth/session') {
          return json({ ...SESSION_BODY, method: 'native' });
        }
        return json([]);
      },
    });
    at('/control/liga-mendocina');

    render(<ControlApp />);

    // Nothing protected renders until the API has answered.
    expect(screen.queryAllByRole('link', { name: 'Panel' })).toHaveLength(0);
    await waitFor(() => expect(document.title).toBe('Dashboard — liga-mendocina'));
    await waitFor(() =>
      expect(screen.queryAllByRole('link', { name: 'Panel' })).not.toHaveLength(0),
    );
    expect(requested[0]).toBe('/api/auth/session');
    expect(controlSession.read()?.subject).toBe('p-1');
  });

  it('treats a 401 from the session endpoint as signed out', async () => {
    let asked = false;
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: RequestInfo | URL) => {
        if (String(input) === '/api/auth/session') {
          asked = true;
          return new Response(JSON.stringify({ message: 'No session' }), { status: 401 });
        }
        return json([]);
      },
    });
    at('/control/liga-mendocina/roles');

    render(<ControlApp />);

    await waitFor(() => expect(asked).toBe(true));
    expect(screen.queryByText('Rol')).toBeNull();
    expect(controlSession.read()).toBeUndefined();
  });

  it('completes the callback and client-side-navigates to returnTo, without a page reload', async () => {
    sessionStorage.setItem(TRANSACTION_KEY, JSON.stringify(transaction()));
    at('/control/callback?code=auth-code-1&state=state-123');

    render(<ControlApp />);

    await waitFor(() => expect(controlSession.read()?.method).toBe('oidc'));
    await waitFor(() => expect(window.location.pathname).toBe('/control/liga-mendocina'));
  });

  it('shows an error and records no session when the callback fails', async () => {
    sessionStorage.setItem(TRANSACTION_KEY, JSON.stringify(transaction({ state: 'other-state' })));
    at('/control/callback?code=auth-code-1&state=state-123');

    render(<ControlApp />);

    await waitFor(() => expect(screen.getByText('No se pudo completar el acceso')).toBeDefined());
    expect(controlSession.read()).toBeUndefined();
  });
});

describe('ControlApp default-returnTo login landing', () => {
  let originalFetch: typeof fetch;

  function membership(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      organizationId: 'org-1',
      organizationAlias: 'liga-mendocina',
      organizationName: 'Liga Mendocina',
      role: 'admin',
      ...overrides,
    };
  }

  function stubFetch(myOrganizations: unknown): void {
    originalFetch = globalThis.fetch;
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: RequestInfo | URL) => {
        const url = String(input);
        if (String(input) === '/api/auth/session') return json(SESSION_BODY);
        if (url === 'https://identity.example/token') {
          return json({ access_token: 'fresh-access-token', expires_in: 3600 });
        }
        if (url.includes('/api/organizations?mine=true')) {
          if (myOrganizations === 'error') {
            return new Response('boom', { status: 500 });
          }
          return json(myOrganizations);
        }
        return json([]);
      },
    });
  }

  afterEach(() => {
    Object.defineProperty(globalThis, 'fetch', { configurable: true, value: originalFetch });
    sessionStorage.clear();
    controlSession.clear();
    at('/control/liga-mendocina');
  });

  it('sends the operator straight to the dashboard when there is exactly one organization', async () => {
    stubFetch([membership()]);
    sessionStorage.setItem(
      TRANSACTION_KEY,
      JSON.stringify(transaction({ returnTo: DEFAULT_RETURN_TO })),
    );
    at('/control/callback?code=auth-code-1&state=state-123');

    render(<ControlApp />);

    await waitFor(() => expect(window.location.pathname).toBe('/control/liga-mendocina'));
  });

  it('shows an explanatory empty state for an operator with no organizations', async () => {
    stubFetch([]);
    sessionStorage.setItem(
      TRANSACTION_KEY,
      JSON.stringify(transaction({ returnTo: DEFAULT_RETURN_TO })),
    );
    at('/control/callback?code=auth-code-1&state=state-123');

    render(<ControlApp />);

    // Test environment resolves to Spanish (no stored/browser preference set),
    // same as every other ControlApp test's expected copy.
    await waitFor(() => expect(screen.getByText('Sin organizaciones todavía')).toBeDefined());
    // Stays on the callback screen rather than the "not found" screen the
    // original bug landed on.
    expect(window.location.pathname).toBe('/control/callback');
  });

  it('shows a picker for an operator with more than one organization, each linking to its dashboard', async () => {
    stubFetch([
      membership(),
      membership({
        organizationId: 'org-2',
        organizationAlias: 'liga-cuyana',
        organizationName: 'Liga Cuyana',
        role: 'viewer',
      }),
    ]);
    sessionStorage.setItem(
      TRANSACTION_KEY,
      JSON.stringify(transaction({ returnTo: DEFAULT_RETURN_TO })),
    );
    at('/control/callback?code=auth-code-1&state=state-123');

    render(<ControlApp />);

    await waitFor(() => expect(screen.getByText('Elegir una organización')).toBeDefined());
    const link = screen.getByRole('link', { name: /Liga Cuyana/ });
    expect(link.getAttribute('href')).toBe('/control/liga-cuyana');

    fireEvent.click(link);
    await waitFor(() => expect(window.location.pathname).toBe('/control/liga-cuyana'));
  });

  it('shows the error view when the organization lookup itself fails', async () => {
    stubFetch('error');
    sessionStorage.setItem(
      TRANSACTION_KEY,
      JSON.stringify(transaction({ returnTo: DEFAULT_RETURN_TO })),
    );
    at('/control/callback?code=auth-code-1&state=state-123');

    render(<ControlApp />);

    await waitFor(() => expect(screen.getByText('No se pudo completar el acceso')).toBeDefined());
  });

  it('leaves a guard-redirected login (a real returnTo) untouched — the redirect decision itself performs no lookup', async () => {
    // The destination screen fetches organizations on its own, afterward, to
    // resolve its nav role — expected and unrelated to this
    // test. What must stay true is narrower: `CompletingLogin`'s redirect
    // decision for a real (non-default) returnTo never awaits that lookup
    // first, so a request to it before the pathname changes would mean the
    // fast path regressed into blocking on one.
    let organizationsRequestedBeforeRedirect = false;
    originalFetch = globalThis.fetch;
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: async (input: RequestInfo | URL) => {
        const url = String(input);
        if (String(input) === '/api/auth/session') return json(SESSION_BODY);
        if (url === 'https://identity.example/token') {
          return json({ access_token: 'fresh-access-token', expires_in: 3600 });
        }
        if (
          url.includes('/api/organizations?mine=true') &&
          window.location.pathname !== '/control/liga-mendocina'
        ) {
          organizationsRequestedBeforeRedirect = true;
        }
        return json([]);
      },
    });
    sessionStorage.setItem(TRANSACTION_KEY, JSON.stringify(transaction()));
    at('/control/callback?code=auth-code-1&state=state-123');

    render(<ControlApp />);

    await waitFor(() => expect(window.location.pathname).toBe('/control/liga-mendocina'));
    expect(organizationsRequestedBeforeRedirect).toBe(false);
  });

  it('navigates from /control to the organization dashboard when exactly one organization exists', async () => {
    stubFetch([membership()]);
    at('/control');
    signIn();
    render(<ControlApp />);

    await waitFor(() => expect(window.location.pathname).toBe('/control/liga-mendocina'));
  });

  it('renders organization picker from /control when multiple organizations exist', async () => {
    stubFetch([
      membership({ organizationId: 'org-1' }),
      membership({
        organizationId: 'org-2',
        organizationAlias: 'liga-sanjuanina',
        organizationName: 'Liga Sanjuanina',
      }),
    ]);

    at('/control');
    signIn();
    render(<ControlApp />);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /Liga Mendocina/ })).toBeDefined();
      expect(screen.getByRole('link', { name: /Liga Sanjuanina/ })).toBeDefined();
    });
  });

  it('removes the SSR loading shell once ControlApp renders a view on /control/login', async () => {
    const shell = document.createElement('main');
    shell.id = 'control-ssr-shell';
    document.body.appendChild(shell);

    at('/control/login');
    render(<ControlApp />);

    await waitFor(() => expect(document.getElementById('control-ssr-shell')).toBeNull());
  });
});
