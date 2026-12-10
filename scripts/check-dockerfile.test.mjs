import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ROOT = new URL('../', import.meta.url).pathname;
const dockerfile = readFileSync(join(REPO_ROOT, 'Dockerfile'), 'utf8');
const dockerignore = readFileSync(join(REPO_ROOT, '.dockerignore'), 'utf8');

function discoverWorkspaceManifests() {
  const manifests = [];
  for (const group of ['apps', 'packages']) {
    const groupDir = join(REPO_ROOT, group);
    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const manifest = `${group}/${entry.name}/package.json`;
      if (existsSync(join(REPO_ROOT, manifest))) {
        manifests.push(manifest);
      }
    }
  }
  return manifests.sort();
}

test('Dockerfile declares BuildKit syntax on line 1', () => {
  const firstLine = dockerfile.split('\n')[0]?.trim();
  assert.equal(firstLine, '# syntax=docker/dockerfile:1');
});

test('Dockerfile copies every workspace package.json before yarn install --immutable', () => {
  const installMatch = dockerfile.match(/^RUN\b[^\n]*(?:\\\n[^\n]*)*yarn install --immutable/m);
  assert.ok(installMatch, 'Dockerfile must run yarn install --immutable');
  const installIndex = installMatch.index ?? -1;
  assert.ok(installIndex > 0);

  const beforeInstall = dockerfile.slice(0, installIndex);
  for (const rootFile of ['package.json', 'yarn.lock', '.yarnrc.yml', '.yarn/patches']) {
    assert.ok(
      beforeInstall.includes(rootFile),
      `Dockerfile must copy ${rootFile} before yarn install --immutable`,
    );
  }

  const manifests = discoverWorkspaceManifests();
  assert.ok(
    manifests.length >= 24,
    `Expected at least 24 workspace manifests, got ${manifests.length}`,
  );
  for (const manifest of manifests) {
    assert.ok(
      beforeInstall.includes(manifest),
      `Dockerfile must copy workspace manifest ${manifest} before yarn install --immutable`,
    );
  }
});

test('Dockerfile copies apps and packages source trees only after yarn install --immutable', () => {
  const installIndex = dockerfile.indexOf('yarn install --immutable');
  assert.ok(installIndex > 0);

  const appsCopyIndex = dockerfile.indexOf('COPY apps apps');
  const packagesCopyIndex = dockerfile.indexOf('COPY packages packages');
  const scriptsCopyIndex = dockerfile.indexOf('COPY scripts scripts');
  assert.ok(
    appsCopyIndex > installIndex,
    'COPY apps apps must appear after yarn install --immutable',
  );
  assert.ok(
    packagesCopyIndex > installIndex,
    'COPY packages packages must appear after yarn install --immutable',
  );
  assert.ok(
    scriptsCopyIndex > installIndex,
    'COPY scripts scripts must appear after yarn install --immutable',
  );
});

test('Dockerfile mounts Yarn cache for both install and production focus', () => {
  assert.match(
    dockerfile,
    /RUN --mount=type=cache,[^\n]*\n?\s*yarn install --immutable/,
    'yarn install --immutable must use --mount=type=cache',
  );
  assert.match(
    dockerfile,
    /RUN --mount=type=cache,[^\n]*\n?\s*yarn workspaces focus --all --production/,
    'yarn workspaces focus --all --production must use --mount=type=cache',
  );
});

test('Dockerfile installs tini, sets tini PID 1 entrypoint, and runs as USER node', () => {
  assert.match(dockerfile, /apt-get install[^\n]*\btini\b/);
  assert.match(dockerfile, /^USER node$/m);
  assert.match(
    dockerfile,
    /^ENTRYPOINT \["\/usr\/bin\/tini", "--", "node", "apps\/copalibre\/dist\/container-entrypoint\.js"\]$/m,
  );
});

test('Dockerfile web stage wires executable POSIX origin-rewrite entrypoint before Caddy CMD', () => {
  const webStageIndex = dockerfile.indexOf('FROM caddy:2.11-alpine AS web');
  assert.ok(webStageIndex > 0, 'Dockerfile must define web stage');
  const webStage = dockerfile.slice(webStageIndex);
  assert.match(
    webStage,
    /^COPY --chmod=755 deploy\/web\/entrypoint\.sh \/usr\/local\/bin\/copalibre-web-entrypoint$/m,
  );
  assert.match(webStage, /^ENTRYPOINT \["\/usr\/local\/bin\/copalibre-web-entrypoint"\]$/m);
  assert.match(
    webStage,
    /^CMD \["caddy", "run", "--config", "\/etc\/caddy\/Caddyfile", "--adapter", "caddyfile"\]$/m,
  );
});

test('Dockerfile preserves backup-drill.js and does not delete dist/test-support', () => {
  const instructions = dockerfile
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n');
  assert.doesNotMatch(instructions, /test-support/);
  assert.ok(
    existsSync(join(REPO_ROOT, 'packages/persistence/src/test-support/backup-drill.ts')),
    'backup-drill source must exist so tsc emits packages/persistence/dist/test-support/backup-drill.js',
  );
});

test('.dockerignore excludes dev-only paths without excluding runtime assets', () => {
  const lines = dockerignore.split('\n').map((line) => line.trim());
  for (const required of [
    'e2e',
    '*.log',
    '.vscode',
    '.idea',
    'Dockerfile*',
    'docker-compose*.yml',
  ]) {
    assert.ok(lines.includes(required), `.dockerignore must exclude ${required}`);
  }
});
