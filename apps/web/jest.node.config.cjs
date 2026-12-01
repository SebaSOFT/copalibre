const {
  DOM_TEST_TS_IGNORE_PATTERNS,
  collectCoverageFrom,
  sharedProjectConfig,
} = require('./jest.shared.cjs');

module.exports = {
  ...sharedProjectConfig,
  displayName: 'web-node',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/src/**/*.test.ts'],
  testPathIgnorePatterns: [
    '/node_modules/',
    '\\.integration\\.test\\.ts$',
    ...DOM_TEST_TS_IGNORE_PATTERNS,
  ],
  collectCoverageFrom,
};
