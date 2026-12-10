import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildRobots, buildSitemap, homePath } from '@copalibre/routing';
import { collectHelpRoutes } from '../integrations/help-sitemap-manifest.mjs';

/**
 * Asserts the built output over the built output.
 *
 * The claims worth checking here are about what the *build* produced — that the
 * page is complete without JavaScript, that the sitemap advertises no operator
 * route — and a unit test over the model cannot see any of them. This is the
 * cheap half of section 7 that needs no browser.
 *
 * English is the primary locale: the unprefixed path carries English
 * chrome, and every other supported language carries the same content
 * translated under its own `/{locale}/` prefix.
 */
const DIST = new URL('../dist/client/', import.meta.url);
const SERVER_DIST = new URL('../dist/server/', import.meta.url);
const read = (path) => readFileSync(new URL(path, DIST), 'utf8');

const failures = [];
let totalChecks = 0;
const check = (label, condition) => {
  totalChecks += 1;
  if (!condition) failures.push(label);
};

const robots = buildRobots('https://play.copalibre.example');
check('robots disallows /control/', robots.includes('Disallow: /control/'));
check('robots disallows /tv/', robots.includes('Disallow: /tv/'));
check(
  'robots advertises runtime origin sitemap',
  robots.includes('Sitemap: https://play.copalibre.example/sitemap.xml'),
);
check(
  'robots.txt is rendered at runtime rather than prerendered into dist/client',
  !existsSync(new URL('robots.txt', DIST)),
);

const controlEntry = read('control/index.html');
check(
  'control entry has a root-relative login fallback',
  /http-equiv="refresh" content="0;url=\/control\/login"/i.test(controlEntry),
);
const controlEntryScript = read('scripts/control-entry.js');
check(
  'control entry loads its redirect from a same-origin script',
  controlEntry.includes('<script src="/scripts/control-entry.js"></script>'),
);
check(
  'control entry preserves the request-time returnTo parameter',
  controlEntryScript.includes('new URLSearchParams(window.location.search)') &&
    controlEntryScript.includes("get('returnTo')") &&
    controlEntryScript.includes("target.searchParams.set('returnTo', returnTo)"),
);
check(
  'control entry does not embed an absolute login origin',
  !/https?:\/\/[^"'<>\s]+\/control\/login/.test(controlEntry + controlEntryScript),
);

const serverEntry = readFileSync(new URL('entry.mjs', SERVER_DIST), 'utf8');
check('server entry bundles sitemap route', serverEntry.includes('sitemap.xml'));
check('server entry bundles robots route', serverEntry.includes('robots.txt'));

const backgroundAssets = new URL('background-removal/1.7.0/assets/', DIST);
const backgroundAssetNames = existsSync(backgroundAssets) ? readdirSync(backgroundAssets) : [];
check(
  'same-origin background-removal resource manifest is built',
  backgroundAssetNames.includes('resources.json'),
);
check(
  'background-removal manifest contains only selected model and runtime resources',
  (() => {
    if (!backgroundAssetNames.includes('resources.json')) return false;
    const resources = JSON.parse(readFileSync(new URL('resources.json', backgroundAssets), 'utf8'));
    return (
      Object.keys(resources).sort().join(',') ===
      [
        '/models/isnet_quint8',
        '/onnxruntime-web/ort-wasm-simd-threaded.mjs',
        '/onnxruntime-web/ort-wasm-simd-threaded.wasm',
      ]
        .sort()
        .join(',')
    );
  })(),
);
check(
  'background-removal assets are present and non-empty',
  backgroundAssetNames.filter((name) => /^[a-f0-9]{64}$/.test(name)).length === 15 &&
    backgroundAssetNames
      .filter((name) => /^[a-f0-9]{64}$/.test(name))
      .every((name) => statSync(new URL(name, backgroundAssets)).size > 0),
);

const NON_PRIMARY_LOCALES = [
  { locale: 'es', name: 'Spanish' },
  { locale: 'fr', name: 'French' },
  { locale: 'pt', name: 'Portuguese' },
  { locale: 'it', name: 'Italian' },
  { locale: 'de', name: 'German' },
  { locale: 'ru', name: 'Russian' },
  { locale: 'zh', name: 'Mandarin' },
];

const sampleRoutes = [
  { input: { organizationAlias: 'liga-mendocina' }, changeFrequency: 'daily' },
  ...NON_PRIMARY_LOCALES.map(({ locale }) => ({
    input: { organizationAlias: 'liga-mendocina', locale },
    changeFrequency: 'daily',
  })),
  {
    input: { organizationAlias: 'liga-mendocina', tournamentAlias: 'apertura-2026' },
    changeFrequency: 'hourly',
  },
  ...NON_PRIMARY_LOCALES.map(({ locale }) => ({
    input: { organizationAlias: 'liga-mendocina', tournamentAlias: 'apertura-2026', locale },
    changeFrequency: 'hourly',
  })),
];

const staticEntries = [
  ...NON_PRIMARY_LOCALES.map(({ locale }) => ({
    path: homePath(locale),
    changeFrequency: 'daily',
  })),
  ...collectHelpRoutes(fileURLToPath(new URL('../src/content/docs', import.meta.url))).map(
    (path) => ({
      path,
      changeFrequency: 'weekly',
    }),
  ),
];

const sitemap = buildSitemap('http://localhost:4321', sampleRoutes, staticEntries);
check(
  'the sitemap has no operator route',
  !/<loc>https?:\/\/[^/<]+\/control(?:\/|<)/.test(sitemap),
);
check('the sitemap has no venue route', !/<loc>https?:\/\/[^/<]+\/tv(?:\/|<)/.test(sitemap));
check('the sitemap lists the English help index', sitemap.includes('/help/</loc>'));
check('the sitemap lists the API reference', sitemap.includes('/help/api-reference/</loc>'));
check('the sitemap lists the organization', sitemap.includes('/liga-mendocina'));
check(
  'the sitemap lists the tournament',
  sitemap.includes('/liga-mendocina/tournaments/apertura-2026'),
);

for (const { locale, name } of NON_PRIMARY_LOCALES) {
  check(`the sitemap lists the ${name} home variant`, sitemap.includes(`/${locale}</loc>`));
  check(`the sitemap lists the ${name} help index`, sitemap.includes(`/${locale}/help/</loc>`));
  check(
    `the sitemap lists the ${name} organization variant`,
    sitemap.includes(`/${locale}/liga-mendocina`),
  );
  check(
    `the sitemap lists the ${name} tournament variant`,
    sitemap.includes(`/${locale}/liga-mendocina/tournaments/apertura-2026`),
  );
}

if (failures.length > 0) {
  process.stderr.write(`Built output failed:\n${failures.map((f) => `  - ${f}`).join('\n')}\n`);
  process.exit(1);
}
process.stdout.write(`Built output verified: ${totalChecks} checks passed.\n`);
