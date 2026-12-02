const base = require('../../jest.config.base.cjs');
const esmExtensionMapper = require('../../jest.esm-mapper.cjs');
const generateJestWorkspaceMapper = require('../../scripts/generate-jest-workspace-mapper.cjs');

/**
 * `.test.ts` suites that touch browser globals (`window`, `document`,
 * `localStorage`, `sessionStorage`, `indexedDB`, `Worker`, `HTMLCanvasElement`,
 * `URL.createObjectURL`, etc.) and therefore require `jsdom` + `jest.setup.cjs`.
 * Every other `.test.ts` suite runs in `web-node` without `jsdom` overhead.
 */
const DOM_TEST_TS_FILES = [
  'src/control/api-client.test.ts',
  'src/control/authoring.test.ts',
  'src/control/lib/activity-formatting.test.ts',
  'src/control/lib/background-removal.test.ts',
  'src/control/lib/control-navigation.test.ts',
  'src/control/lib/descriptor-builder.test.ts',
  'src/control/lib/device-heartbeat.test.ts',
  'src/control/lib/image-upload.test.ts',
  'src/control/lib/offline-queue.test.ts',
  'src/control/lib/profile-builder.test.ts',
  'src/control/session/csrf.test.ts',
  'src/control/session/native-refresh.test.ts',
  'src/control/session/oidc-silent-renew.test.ts',
  'src/control/session/session-store.test.ts',
  'src/control/session/silent-renewal.test.ts',
  'src/lib/deferred-stylesheets.test.ts',
  'src/lib/entrant-highlight.test.ts',
  'src/lib/image-fallback.test.ts',
  'src/lib/live-scoreboard-hooks.test.ts',
  'src/lib/live-surfaces.test.ts',
  'src/lib/player-dialog-content.test.ts',
  'src/lib/public-live-scoreboards.test.ts',
  'src/lib/public-match-counters.test.ts',
  'src/lib/public-schedule-live.test.ts',
  'src/lib/schedule-travel.test.ts',
  'src/lib/theme-init-script.test.ts',
  'src/lib/theme-preference.test.ts',
  'src/lib/ticker-live.test.ts',
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const DOM_TEST_TS_IGNORE_PATTERNS = DOM_TEST_TS_FILES.map(
  (file) => `<rootDir>/${escapeRegex(file)}$`,
);

const sharedProjectConfig = {
  ...base,
  setupFilesAfterEnv: ['<rootDir>/jest.after-env.ts'],
  // The base preset lists only `.ts`; without `.tsx` here jest treats the
  // control app as CommonJS and tries to `require()` an ES module.
  extensionsToTreatAsEsm: ['.ts', '.tsx'],
  // The base preset compiles .ts; the control app is .tsx and needs the JSX
  // transform turned on, which is the one thing it does not inherit.
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: {
          module: 'nodenext',
          moduleResolution: 'nodenext',
          target: 'ES2023',
          jsx: 'react-jsx',
          esModuleInterop: true,
          strict: true,
          isolatedModules: true,
        },
      },
    ],
  },
  // `.tsx` first: the shared mapper strips the extension, and jest's default
  // resolution order finds a directory or a `.js` before a sibling `.tsx`.
  moduleFileExtensions: ['tsx', 'ts', 'js', 'json'],
  moduleNameMapper: {
    ...esmExtensionMapper,
    ...generateJestWorkspaceMapper(__dirname),
  },
};

// The view model and the route list; the .astro templates are covered by the
// build test, which renders them for real.
const collectCoverageFrom = [
  'src/lib/**/*.ts',
  'src/control/**/*.ts',
  'src/control/**/*.tsx',
  'src/components/**/*.ts',
  'src/components/**/*.tsx',
  '!src/**/*.test.ts',
  '!src/**/*.test.tsx',
  '!src/components/**/*.test-support.tsx',
  '!src/components/tv/tv-dashboard-story-fixtures.tsx',
  '!src/components/tv/tv-organism-story-args.ts',
  // Stories are a development surface, not shipped code: they exist to be
  // looked at in the workbench, and the components they exercise are covered
  // by the unit tests beside them. Counting them measures how much of the
  // review tool a test suite drives, which is not a number worth a threshold.
  '!src/**/*.stories.tsx',
  '!src/control/components/ui/story-matrix.tsx',
  '!src/control/components/ui/story-text.ts',
];

const coverageThreshold = {
  global: { lines: 90, branches: 85, functions: 90, statements: 90 },
};

module.exports = {
  DOM_TEST_TS_FILES,
  DOM_TEST_TS_IGNORE_PATTERNS,
  sharedProjectConfig,
  collectCoverageFrom,
  coverageThreshold,
};
