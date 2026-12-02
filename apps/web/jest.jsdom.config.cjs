const {
  DOM_TEST_TS_FILES,
  collectCoverageFrom,
  sharedProjectConfig,
} = require('./jest.shared.cjs');

module.exports = {
  ...sharedProjectConfig,
  displayName: 'web-jsdom',
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/jest.setup.cjs'],
  testMatch: [
    '<rootDir>/src/**/*.test.tsx',
    ...DOM_TEST_TS_FILES.map((file) => `<rootDir>/${file}`),
  ],
  testPathIgnorePatterns: ['/node_modules/', '\\.integration\\.test\\.ts$'],
  collectCoverageFrom,
};
