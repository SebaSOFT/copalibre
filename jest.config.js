import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const rootDir = path.dirname(fileURLToPath(import.meta.url));

const projectConfigs = ['apps', 'packages'].flatMap((group) =>
  readdirSync(path.join(rootDir, group))
    .sort()
    .map((name) => path.join(rootDir, group, name, 'jest.config.cjs'))
    .filter((configPath) => existsSync(configPath))
    .flatMap((configPath) => {
      const loaded = require(configPath);
      if (Array.isArray(loaded.projects)) {
        const workspaceDir = path.dirname(configPath);
        return loaded.projects.map((entry) =>
          typeof entry === 'string' ? entry.replace('<rootDir>', workspaceDir) : entry,
        );
      }
      return [configPath];
    }),
);

export default {
  projects: projectConfigs,
};
