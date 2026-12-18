import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import semver from 'semver';
import { parse as parseYaml } from 'yaml';

const REPO_ROOT = new URL('../', import.meta.url).pathname;
const dockerfile = readFileSync(join(REPO_ROOT, 'Dockerfile'), 'utf8');
const dockerignore = readFileSync(join(REPO_ROOT, '.dockerignore'), 'utf8');
const caddyGoMod = readFileSync(join(REPO_ROOT, 'deploy/web/caddy/go.mod'), 'utf8');
const compose = parseYaml(readFileSync(join(REPO_ROOT, 'docker-compose.yml'), 'utf8'));

// The web stage's base is an Alpine release; the tests do not pin which one.
const WEB_STAGE_FROM = /^FROM alpine:\d+\.\d+ AS web$/m;

// Minimum versions of the Caddy module's dependencies. Each one fixes an advisory
// that the release image scan reports against the binary.
const PATCHED_FLOORS = {
  'golang.org/x/net': '0.64.0',
  'github.com/klauspost/compress': '1.20.2',
  'go.opentelemetry.io/otel/sdk': '1.47.0',
  'go.opentelemetry.io/otel/trace': '1.47.0',
  'go.opentelemetry.io/otel/sdk/log': '1.47.0',
  'github.com/go-jose/go-jose/v4': '4.1.6',
};

// Returns the version a go.mod file requires for one module path, or undefined.
// Handles both `require path version` lines and lines inside a `require (...)` block.
// Paths match as whole tokens, so `otel/sdk` never picks up `otel/sdk/log`.
function requiredVersion(goMod, modulePath) {
  for (const line of goMod.split('\n')) {
    const tokens = line.trim().split(/\s+/);
    if (tokens[0] === 'require') tokens.shift();
    if (tokens[0] === modulePath && tokens[1]?.startsWith('v')) return tokens[1];
  }
  return undefined;
}

// Lists the floor modules that a go.mod file leaves below their patched version,
// or does not require at all.
function unpatchedModules(goMod) {
  return Object.keys(PATCHED_FLOORS).filter((modulePath) => {
    const version = requiredVersion(goMod, modulePath);
    return version === undefined || semver.lt(version.slice(1), PATCHED_FLOORS[modulePath]);
  });
}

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
  assert.match(dockerfile, /apk add --no-cache[^\n]*\btini\b/);
  assert.match(dockerfile, /^USER node$/m);
  assert.match(
    dockerfile,
    /^ENTRYPOINT \["\/sbin\/tini", "--", "node", "apps\/copalibre\/dist\/container-entrypoint\.js"\]$/m,
  );
});

test('Dockerfile runs both Node stages on the same Alpine base and uses apk, not apt-get', () => {
  const nodeStages = [...dockerfile.matchAll(/^FROM (node:\S+) AS (build|runtime)$/gm)];
  assert.deepEqual(
    nodeStages.map((match) => match[2]).sort(),
    ['build', 'runtime'],
    'Dockerfile must define the build and runtime Node stages',
  );
  // Native packages are built against the C library of the stage that installs them.
  for (const [, tag] of nodeStages) {
    assert.match(tag, /^node:\d+-alpine$/, `${tag} must be an Alpine Node base`);
  }
  assert.equal(nodeStages[0][1], nodeStages[1][1], 'both Node stages must share one base tag');
  assert.doesNotMatch(dockerfile, /apt-get/);
  assert.doesNotMatch(dockerfile, /--recursive|--parents/, 'BusyBox takes only short options');
});

test('Dockerfile runtime removes the npm, corepack and yarn launchers from the base image', () => {
  const runtimeStage = dockerfile.slice(dockerfile.indexOf('AS runtime'));
  for (const launcher of ['/usr/local/bin/npm', '/usr/local/bin/corepack', '/usr/local/bin/yarn']) {
    assert.match(runtimeStage, new RegExp(`${launcher}\\b`), `runtime must remove ${launcher}`);
  }
});

test('Dockerfile web stage wires executable POSIX origin-rewrite entrypoint before Caddy CMD', () => {
  const webStageIndex = dockerfile.search(WEB_STAGE_FROM);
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

test('Dockerfile builds Caddy in a caddy stage before the web stage, with -mod=readonly and without CGO', () => {
  const caddyStageIndex = dockerfile.search(/^FROM --platform=\$BUILDPLATFORM golang:/m);
  const webStageIndex = dockerfile.search(WEB_STAGE_FROM);
  assert.ok(caddyStageIndex > 0, 'Dockerfile must define a caddy build stage');
  assert.ok(caddyStageIndex < webStageIndex, 'the caddy stage must come before the web stage');

  const caddyStage = dockerfile.slice(caddyStageIndex, webStageIndex);
  assert.match(caddyStage, /^FROM --platform=\$BUILDPLATFORM golang:\S+-alpine AS caddy$/m);
  assert.match(caddyStage, /^COPY deploy\/web\/caddy\/ \.\/$/m);
  assert.match(caddyStage, /-mod=readonly/, 'the build must refuse go.mod or go.sum drift');
  assert.match(caddyStage, /CGO_ENABLED=0/);
});

test('Dockerfile web stage starts from alpine, not from a Caddy image', () => {
  assert.match(dockerfile, WEB_STAGE_FROM);
  assert.doesNotMatch(dockerfile, /^FROM caddy:/m);
});

test('Dockerfile web stage installs ca-certificates and mailcap, and makes the Caddy directories', () => {
  const webStage = dockerfile.slice(dockerfile.search(WEB_STAGE_FROM));
  assert.match(webStage, /apk add --no-cache ca-certificates mailcap/);
  assert.match(webStage, /\/config\/caddy/);
  assert.match(webStage, /\/data\/caddy/);
  assert.match(webStage, /^ENV XDG_CONFIG_HOME=\/config XDG_DATA_HOME=\/data$/m);
  assert.match(webStage, /^WORKDIR \/srv$/m);
});

test('Dockerfile web stage copies the built Caddy binary after apk upgrade', () => {
  const webStageIndex = dockerfile.search(WEB_STAGE_FROM);
  const webStage = dockerfile.slice(webStageIndex);
  const upgradeIndex = webStage.indexOf('RUN apk upgrade --no-cache');
  const copyIndex = webStage.search(/^COPY --from=caddy \/out\/caddy \/usr\/bin\/caddy$/m);
  assert.ok(upgradeIndex > 0, 'web stage must run apk upgrade');
  assert.ok(copyIndex > upgradeIndex, 'the binary copy must come after apk upgrade');
});

test('Dockerfile golang tag is at least the Go version declared in deploy/web/caddy/go.mod', () => {
  const tag = dockerfile.match(
    /^FROM --platform=\$BUILDPLATFORM golang:(\d+(?:\.\d+)*)-alpine AS caddy$/m,
  );
  assert.ok(tag, 'caddy stage must name a golang:<version>-alpine base');
  const goDirective = caddyGoMod.match(/^go (\d+(?:\.\d+)*)$/m)?.[1];
  assert.ok(goDirective, 'go.mod must declare a go directive');
  assert.ok(
    semver.gte(semver.coerce(tag[1]), semver.coerce(goDirective)),
    `golang:${tag[1]} is older than go.mod's go ${goDirective}`,
  );
});

test('deploy/web/caddy/go.mod requires the patched dependency floors', () => {
  assert.deepEqual(unpatchedModules(caddyGoMod), []);
});

test('deploy/web/caddy/go.mod does not require go-jose v3, which has no fixed release', () => {
  assert.equal(requiredVersion(caddyGoMod, 'github.com/go-jose/go-jose/v3'), undefined);
});

test('the module lookup matches whole paths, so otel/sdk ignores otel/sdk/log', () => {
  const sdkLogOnly =
    'require (\n\tgo.opentelemetry.io/otel/sdk/log v1.0.0 // indirect\n' +
    '\tgo.opentelemetry.io/otel/sdk/metric v1.0.0 // indirect\n)\n';
  assert.equal(requiredVersion(sdkLogOnly, 'go.opentelemetry.io/otel/sdk'), undefined);
  assert.equal(requiredVersion(sdkLogOnly, 'go.opentelemetry.io/otel/sdk/log'), 'v1.0.0');
});

test('the patched-floor check rejects golang.org/x/net v0.60.0', () => {
  const olderNet = caddyGoMod.replace(/golang\.org\/x\/net v\S+/, 'golang.org/x/net v0.60.0');
  assert.notEqual(olderNet, caddyGoMod, 'fixture must change the x/net requirement');
  assert.deepEqual(unpatchedModules(olderNet), ['golang.org/x/net']);
});

test('Compose gateway runs the web image, built from the same target, with Caddy as entrypoint', () => {
  const { gateway, web } = compose.services;
  assert.equal(gateway.image, web.image, 'gateway must run the same image as web');
  assert.deepEqual(gateway.build, web.build, 'gateway must build from the same target as web');
  assert.equal(gateway.entrypoint[0], 'caddy', 'gateway entrypoint must start Caddy directly');
  assert.ok(
    gateway.entrypoint.includes('/etc/caddy/Caddyfile'),
    'gateway entrypoint must read /etc/caddy/Caddyfile',
  );
  const mounts = gateway.volumes.map((volume) => volume.split(':'));
  assert.ok(
    mounts.some(
      ([source, target]) =>
        target === '/etc/caddy/Caddyfile' && source.endsWith('deploy/gateway/Caddyfile'),
    ),
    'gateway must mount deploy/gateway/Caddyfile at /etc/caddy/Caddyfile',
  );
});
