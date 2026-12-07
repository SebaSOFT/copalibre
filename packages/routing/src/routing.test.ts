import {
  PRIMARY_LOCALE,
  RouteError,
  buildRobots,
  buildSitemap,
  controlPath,
  homePath,
  parseControlPath,
  publicPath,
  publicStreamPath,
  tvPath,
  tvStreamPath,
  viewQuery,
} from './index.js';

const BASE = { organizationAlias: 'liga-mendocina', tournamentAlias: 'apertura-2026' };

describe('canonical public paths', () => {
  it.each([
    [{ organizationAlias: 'liga-mendocina' }, '/liga-mendocina'],
    [BASE, '/liga-mendocina/tournaments/apertura-2026'],
    [{ ...BASE, stageNumber: 2 }, '/liga-mendocina/tournaments/apertura-2026/stages/2'],
    [
      { ...BASE, stageNumber: 2, matchNumber: 7 },
      '/liga-mendocina/tournaments/apertura-2026/stages/2/matches/7',
    ],
    [
      { ...BASE, stageNumber: 2, roundNumber: 3, matchNumber: 7 },
      '/liga-mendocina/tournaments/apertura-2026/stages/2/rounds/3/matches/7',
    ],
    [
      { ...BASE, participantAlias: 'casa-de-italia' },
      '/liga-mendocina/tournaments/apertura-2026/participants/casa-de-italia',
    ],
    [{ ...BASE, clubIndex: true }, '/liga-mendocina/tournaments/apertura-2026/clubs'],
    [
      { ...BASE, clubAlias: 'club-hispano' },
      '/liga-mendocina/tournaments/apertura-2026/clubs/club-hispano',
    ],
    [
      { ...BASE, clubAlias: 'club-hispano', locale: 'es' },
      '/es/liga-mendocina/tournaments/apertura-2026/clubs/club-hispano',
    ],
    [
      { organizationAlias: 'liga-mendocina', clubAlias: 'club-hispano' },
      '/liga-mendocina/clubs/club-hispano',
    ],
    [
      { organizationAlias: 'liga-mendocina', clubAlias: 'club-hispano', locale: 'es' },
      '/es/liga-mendocina/clubs/club-hispano',
    ],
  ])('builds %j', (input, expected) => {
    expect(publicPath(input)).toBe(expected);
  });

  it('refuses a club index that names no tournament', () => {
    expect(() => publicPath({ organizationAlias: 'liga-mendocina', clubIndex: true })).toThrow(
      RouteError,
    );
  });

  it('has a home', () => {
    expect(homePath()).toBe('/');
  });
});

describe('every surface from one input', () => {
  it('derives control, TV and the stream by prefix, not by hand', () => {
    // Three call sites assembling the same path is three chances to drop a
    // segment, and the surfaces then disagree about what a match is called.
    expect(controlPath(BASE)).toBe('/control/liga-mendocina/tournaments/apertura-2026');
    expect(tvPath(BASE)).toBe('/tv/liga-mendocina/tournaments/apertura-2026');
    expect(publicStreamPath(BASE)).toBe('/events/public/liga-mendocina/tournaments/apertura-2026');
  });

  it('pins the TV path to one match by number, never by id', () => {
    expect(tvPath({ ...BASE, stageNumber: 1, matchNumber: 5 })).toBe(
      '/tv/liga-mendocina/tournaments/apertura-2026/stages/1/matches/5',
    );
  });

  it('keeps the locale prefix out of control and TV paths', () => {
    expect(controlPath({ ...BASE, locale: 'es' })).toBe(
      '/control/liga-mendocina/tournaments/apertura-2026',
    );
  });

  it('refuses a stream that names no tournament', () => {
    expect(() => publicStreamPath({ organizationAlias: 'liga-mendocina' })).toThrow(RouteError);
  });

  it('derives the TV stream the same way as the TV page', () => {
    expect(tvStreamPath(BASE)).toBe('/events/tv/liga-mendocina/tournaments/apertura-2026');
  });

  it('refuses a TV stream that names no tournament', () => {
    expect(() => tvStreamPath({ organizationAlias: 'liga-mendocina' })).toThrow(RouteError);
  });
});

describe('what a URL may not contain', () => {
  it('refuses a UUID where an alias belongs', () => {
    // A URL is read aloud, typed from a poster and pasted into a message.
    expect(() => publicPath({ organizationAlias: '019fbdac-f248-73f9-97e8-7f06ece633d2' })).toThrow(
      /read aloud/,
    );
  });

  it.each(['Liga', 'liga_mendocina', 'liga mendocina', 'liga--x', '-liga'])(
    'refuses "%s" as an alias',
    (alias) => {
      expect(() => publicPath({ organizationAlias: alias })).toThrow(RouteError);
    },
  );

  it.each([0, -1, 1.5])('refuses %s as a scoped number', (stageNumber) => {
    expect(() => publicPath({ ...BASE, stageNumber })).toThrow(RouteError);
  });

  it('refuses a segment whose parent is missing', () => {
    expect(() => publicPath({ organizationAlias: 'liga-mendocina', stageNumber: 1 })).toThrow(
      /belongs to a tournament/,
    );
    expect(() => publicPath({ ...BASE, matchNumber: 3 })).toThrow(/belongs to a stage/);
  });
});

describe('locale', () => {
  it('omits the prefix for the primary locale', () => {
    expect(publicPath({ ...BASE, locale: PRIMARY_LOCALE })).toBe(publicPath(BASE));
    expect(homePath(PRIMARY_LOCALE)).toBe('/');
  });

  it('prefixes every other locale', () => {
    expect(publicPath({ ...BASE, locale: 'es' })).toBe(
      '/es/liga-mendocina/tournaments/apertura-2026',
    );
    expect(homePath('pt-BR')).toBe('/pt-BR');
  });

  it('refuses something that is not a locale tag', () => {
    expect(() => publicPath({ ...BASE, locale: 'español' })).toThrow(RouteError);
  });
});

describe('view state is a query, never a path', () => {
  it('puts mode and filters in the query string', () => {
    // A path is an identity; a query is a way of looking at it. A filter in the
    // path mints a second canonical URL for one resource.
    expect(viewQuery({ viewMode: 'broadcast', filters: { stage: 'finals' } })).toBe(
      '?mode=broadcast&stage=finals',
    );
  });

  it('says nothing for the default view', () => {
    expect(viewQuery({ viewMode: 'default' })).toBe('');
    expect(viewQuery({})).toBe('');
  });

  it('carries the TV overlay mode for chroma-key capture', () => {
    expect(viewQuery({ viewMode: 'overlay' })).toBe('?mode=overlay');
  });
});

// Alias-redirect resolution moved to packages/domain/src/aliasing.ts,
// tests moved with it to packages/domain/src/aliasing.test.ts. This package
// no longer exports resolveAlias/AliasRedirect/AliasResolution.

describe('what a crawler is told', () => {
  const sitemap = buildSitemap('https://copalibre.test/', [
    { input: BASE, lastModified: '2026-08-01', changeFrequency: 'hourly' },
    { input: { ...BASE, stageNumber: 1 } },
  ]);

  it('lists public routes with the origin', () => {
    expect(sitemap).toContain(
      '<loc>https://copalibre.test/liga-mendocina/tournaments/apertura-2026</loc>',
    );
    expect(sitemap).toContain('<lastmod>2026-08-01</lastmod>');
  });

  it('cannot contain an operator or venue route, because the builder cannot make one', () => {
    expect(sitemap).not.toContain('/control/');
    expect(sitemap).not.toContain('/tv/');
  });

  it('disallows the non-public surfaces by name as well', () => {
    const robots = buildRobots('https://copalibre.test');

    expect(robots).toContain('Disallow: /control/');
    expect(robots).toContain('Disallow: /tv/');
    expect(robots).toContain('Sitemap: https://copalibre.test/sitemap.xml');
  });

  it('escapes what it interpolates', () => {
    expect(buildSitemap('https://x.test', [{ input: BASE, lastModified: '<bad>' }])).toContain(
      '&lt;bad&gt;',
    );
  });

  it('includes validated static entries, deduplicates root, and rejects non-indexable prefixes', () => {
    const withStatic = buildSitemap(
      'https://copalibre.test/',
      [{ input: BASE, lastModified: '2026-08-01T10:00:00.000Z', changeFrequency: 'hourly' }],
      [
        { path: '/', changeFrequency: 'daily' },
        { path: '/es', changeFrequency: 'daily' },
        { path: '/es', changeFrequency: 'daily' },
        { path: '/help/', lastModified: '2026-08-01', changeFrequency: 'weekly' },
        { path: '/es/help/getting-started/', changeFrequency: 'weekly' },
      ],
    );

    expect(withStatic.match(/<loc>https:\/\/copalibre\.test\/<\/loc>/g)).toHaveLength(1);
    expect(withStatic.match(/<loc>https:\/\/copalibre\.test\/es<\/loc>/g)).toHaveLength(1);
    expect(withStatic).toContain(
      '<loc>https://copalibre.test/help/</loc><lastmod>2026-08-01</lastmod><changefreq>weekly</changefreq>',
    );
    expect(withStatic).toContain('<loc>https://copalibre.test/es/help/getting-started/</loc>');

    for (const badPath of [
      'help/',
      '/control',
      '/control/app',
      '/tv',
      '/tv/liga/tournaments/t1',
      '/events/public',
      '/invitations/accept',
    ]) {
      expect(() => buildSitemap('https://copalibre.test', [], [{ path: badPath }])).toThrow(
        RouteError,
      );
    }
  });
});

describe('parseControlPath', () => {
  it.each([
    ['/control', { screen: 'root' }],
    ['/control/', { screen: 'root' }],
    ['/control/callback', { screen: 'callback' }],
    // The file that mounts Control: where an accepted invitation lands.
    ['/control/app', { screen: 'root' }],
    ['/control/app/', { screen: 'root' }],
    ['/control/app-fc', { screen: 'dashboard', organizationAlias: 'app-fc' }],
    ['/control/silent-renew-callback', { screen: 'silent-renew-callback' }],
    // A real organization alias that merely starts with the reserved word
    // stays an ordinary dashboard, not the callback screen.
    ['/control/callback-league', { screen: 'dashboard', organizationAlias: 'callback-league' }],
    ['/control/liga-mendocina', { screen: 'dashboard', organizationAlias: 'liga-mendocina' }],
    [
      '/control/liga-mendocina/tournaments',
      { screen: 'tournaments', organizationAlias: 'liga-mendocina' },
    ],
    [
      '/control/liga-mendocina/live',
      { screen: 'liveConsole', organizationAlias: 'liga-mendocina' },
    ],
    [
      '/control/liga-mendocina/organization',
      { screen: 'organization', organizationAlias: 'liga-mendocina' },
    ],
    [
      '/control/liga-mendocina/analytics',
      { screen: 'analytics', organizationAlias: 'liga-mendocina' },
    ],
    ['/control/login', { screen: 'login' }],
    ['/control/forgot-password', { screen: 'forgot-password' }],
    ['/control/reset-password', { screen: 'reset-password' }],
    ['/control/platform', { screen: 'platformAdministration' }],
    [
      '/control/platform/disciplines/orbital-frisbee',
      { screen: 'disciplineDocument', disciplineAlias: 'orbital-frisbee' },
    ],
    ['/control/liga-mendocina/roles', { screen: 'roles', organizationAlias: 'liga-mendocina' }],
    [
      '/control/liga-mendocina/audit-trail',
      { screen: 'auditTrail', organizationAlias: 'liga-mendocina' },
    ],
    [
      '/control/liga-mendocina/preferences',
      { screen: 'preferences', organizationAlias: 'liga-mendocina' },
    ],
    [
      '/control/liga-mendocina/tournaments/new',
      { screen: 'newTournament', organizationAlias: 'liga-mendocina' },
    ],
    ['/control/liga-mendocina/clubs', { screen: 'clubs', organizationAlias: 'liga-mendocina' }],
    [
      '/control/liga-mendocina/clubs/00000000-0000-7000-8000-000000000002/portal/members',
      {
        screen: 'clubPortalMembers',
        organizationAlias: 'liga-mendocina',
        clubId: '00000000-0000-7000-8000-000000000002',
      },
    ],
    [
      '/control/liga-mendocina/clubs/00000000-0000-7000-8000-000000000002/portal/tournaments/apertura-2026/roster',
      {
        screen: 'clubPortalRoster',
        organizationAlias: 'liga-mendocina',
        clubId: '00000000-0000-7000-8000-000000000002',
        tournamentAlias: 'apertura-2026',
      },
    ],
    [
      '/control/liga-mendocina/resources',
      { screen: 'resources', organizationAlias: 'liga-mendocina' },
    ],
    [
      '/control/liga-mendocina/persons/00000000-0000-7000-8000-000000000001',
      {
        screen: 'personProfile',
        organizationAlias: 'liga-mendocina',
        personId: '00000000-0000-7000-8000-000000000001',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026',
      {
        screen: 'tournamentHub',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/registrations',
      {
        screen: 'registrations',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/settings',
      {
        screen: 'tournamentSettings',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/ruleset',
      {
        screen: 'tournamentRuleset',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/reports',
      { screen: 'reports', organizationAlias: 'liga-mendocina', tournamentAlias: 'apertura-2026' },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/matches-view',
      {
        screen: 'matchesView',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/broadcaster',
      {
        screen: 'broadcaster',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/matches/00000000-0000-7000-8000-000000000001',
      {
        screen: 'matchConsole',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        matchId: '00000000-0000-7000-8000-000000000001',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/matches/00000000-0000-7000-8000-000000000001/load',
      {
        screen: 'loadMatchData',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        matchId: '00000000-0000-7000-8000-000000000001',
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1',
      {
        screen: 'stageHub',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        stageNumber: 1,
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/seeding',
      {
        screen: 'seeding',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        stageNumber: 1,
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/2/standings',
      {
        screen: 'standings',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        stageNumber: 2,
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/zones',
      {
        screen: 'zoneGroups',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        stageNumber: 1,
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/2/qualification',
      {
        screen: 'qualification',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        stageNumber: 2,
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/zones/2/promotion',
      {
        screen: 'promotionPlan',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        stageNumber: 1,
        zoneNumber: 2,
      },
    ],
    [
      '/control/liga-mendocina/tournaments/apertura-2026/stages/1/schedule',
      {
        screen: 'schedule',
        organizationAlias: 'liga-mendocina',
        tournamentAlias: 'apertura-2026',
        stageNumber: 1,
      },
    ],
  ] as const)('matches %s', (pathname, expected) => {
    expect(parseControlPath(pathname)).toEqual(expected);
  });

  it.each([
    ['/'],
    ['/liga-mendocina'],
    ['/control/liga-mendocina/tournaments/apertura-2026/stages/1/unknown'],
    ['/control/liga-mendocina/tournaments/apertura-2026/matches'],
    ['/control/liga-mendocina/persons'],
    ['/control/platform/disciplines'],
  ])('finds no match for %s', (pathname) => {
    expect(parseControlPath(pathname)).toBeUndefined();
  });

  it('does not throw on a non-numeric stage segment', () => {
    expect(
      parseControlPath(
        '/control/liga-mendocina/tournaments/apertura-2026/stages/not-a-number/seeding',
      ),
    ).toBeUndefined();
  });
});
