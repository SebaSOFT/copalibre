import { DEFAULT_PUBLIC_ORIGIN, resolvePublicOrigin } from './public-origin.js';

describe('resolvePublicOrigin', () => {
  const originalAppUrl = process.env.COPALIBRE_APP_URL;
  const originalSite = process.env.COPALIBRE_SITE;

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.COPALIBRE_APP_URL;
    } else {
      process.env.COPALIBRE_APP_URL = originalAppUrl;
    }
    if (originalSite === undefined) {
      delete process.env.COPALIBRE_SITE;
    } else {
      process.env.COPALIBRE_SITE = originalSite;
    }
  });

  it('prefers COPALIBRE_APP_URL over COPALIBRE_SITE and Astro.site, normalizing to origin', () => {
    expect(
      resolvePublicOrigin({
        site: new URL('http://localhost:4321/'),
        env: {
          COPALIBRE_APP_URL: '  https://user:pass@PLAY.COPALIBRE.APP:8443/subpath/?q=1#frag  ',
          COPALIBRE_SITE: 'https://docs.copalibre.app/',
        },
      }),
    ).toBe('https://play.copalibre.app:8443');
  });

  it('accepts plain http COPALIBRE_APP_URL and strips trailing slash', () => {
    expect(
      resolvePublicOrigin({
        site: new URL('https://ignored.example/'),
        env: { COPALIBRE_APP_URL: 'http://localhost:8080/' },
      }),
    ).toBe('http://localhost:8080');
  });

  it.each(['', '   ', 'not-a-url', 'ftp://play.copalibre.app', 'mailto:ops@copalibre.app'])(
    'ignores invalid or non-http(s) COPALIBRE_APP_URL (%j) and falls back to COPALIBRE_SITE',
    (invalidAppUrl) => {
      expect(
        resolvePublicOrigin({
          site: new URL('http://localhost:4321'),
          env: {
            COPALIBRE_APP_URL: invalidAppUrl,
            COPALIBRE_SITE: 'https://site-fallback.copalibre.app/nested',
          },
        }),
      ).toBe('https://site-fallback.copalibre.app');
    },
  );

  it.each(['', '   ', '://broken', 'ftp://files.copalibre.app'])(
    'ignores invalid COPALIBRE_SITE (%j) and falls back to Astro.site',
    (invalidSite) => {
      expect(
        resolvePublicOrigin({
          site: new URL('https://astro-site.copalibre.app/base/'),
          env: {
            COPALIBRE_SITE: invalidSite,
          },
        }),
      ).toBe('https://astro-site.copalibre.app');
    },
  );

  it('accepts string site values and ignores non-http(s) site objects', () => {
    expect(
      resolvePublicOrigin({
        site: 'https://string-site.copalibre.app/welcome',
        env: {},
      }),
    ).toBe('https://string-site.copalibre.app');

    expect(
      resolvePublicOrigin({
        site: new URL('ftp://ftp-site.copalibre.app'),
        env: {},
      }),
    ).toBe(DEFAULT_PUBLIC_ORIGIN);
  });

  it('falls back to http://localhost:4321 when env and site are absent or blank', () => {
    expect(resolvePublicOrigin({ site: '', env: {} })).toBe('http://localhost:4321');
    delete process.env.COPALIBRE_APP_URL;
    delete process.env.COPALIBRE_SITE;
    expect(resolvePublicOrigin()).toBe('http://localhost:4321');
  });

  it('reads process.env by default when env option is omitted', () => {
    process.env.COPALIBRE_APP_URL = 'https://play.copalibre.app/';
    expect(resolvePublicOrigin({ site: new URL('http://localhost:4321') })).toBe(
      'https://play.copalibre.app',
    );
  });
});
