import { describe, it, expect } from '@jest/globals';
import { SUPPORTED_LANGUAGES } from '@copalibre/domain';
import { homePath } from '@copalibre/routing';
import { getLocaleHomePath } from './locale.js';
import { buildStaticSitemapEntries } from './public-routes.js';
import { buildHreflangAlternates } from './seo.js';

const SITE = 'https://x.test';

describe('localized home canonical', () => {
  it.each(SUPPORTED_LANGUAGES)('uses the routing builder for %s', (locale) => {
    expect(getLocaleHomePath(locale)).toBe(homePath(locale));
  });

  it.each(SUPPORTED_LANGUAGES.filter((locale) => locale !== 'en'))(
    'lists the %s home in the sitemap with the same path',
    (locale) => {
      const paths = buildStaticSitemapEntries([]).map((entry) => entry.path);
      expect(paths).toContain(getLocaleHomePath(locale));
    },
  );

  it.each(SUPPORTED_LANGUAGES)(
    'declares the same URL for %s in its own hreflang alternate',
    (locale) => {
      const alternates = buildHreflangAlternates(SITE, getLocaleHomePath(locale));
      const own = alternates.find((alternate) => alternate.hreflang === locale);
      expect(own?.href).toBe(`${SITE}${homePath(locale)}`);
    },
  );

  it('ends with a slash only for the English home', () => {
    for (const locale of SUPPORTED_LANGUAGES) {
      const path = getLocaleHomePath(locale);
      if (locale === 'en') {
        expect(path).toBe('/');
      } else {
        expect(path.endsWith('/')).toBe(false);
      }
    }
  });
});
