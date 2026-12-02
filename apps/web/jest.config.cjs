const { collectCoverageFrom, coverageThreshold } = require('./jest.shared.cjs');

module.exports = {
  projects: ['<rootDir>/jest.node.config.cjs', '<rootDir>/jest.jsdom.config.cjs'],
  collectCoverageFrom,
  coverageThreshold,
};
