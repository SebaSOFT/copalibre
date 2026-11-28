import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { installStubs } from './test-stubs.mjs';
import { ASSET_NAMES, MANIFEST_NAME, writeRelease } from './write-release-manifest.mjs';

/**
 * The release tooling runs from its own checkout (.release-tooling) while the release is read from
 * the working directory. These tests run each script from a directory that is not the repository,
 * with the release in that directory, and check that the release is what gets read.
 */

const TOOLING = new URL('../../', import.meta.url).pathname;
const WRM = join(TOOLING, 'scripts/release/write-release-manifest.mjs');
const VERIFY = join(TOOLING, 'scripts/verify-release-source.mjs');
const REPAIR = join(TOOLING, 'scripts/release/repair.sh');
const REVISION = 'c'.repeat(40);
const VERSION = '2.0.0';
const TAG = `v${VERSION}`;

const root = mkdtempSync(join(tmpdir(), 'tooling-location-test-'));
after(() => rmSync(root, { recursive: true, force: true }));
let counter = 0;

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const git = (cwd, args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    encoding: 'utf8',
  }).trim();

/** A release checkout: its own install.sh (different from the tooling's) and a version tag. */
function releaseCheckout({ tagOnHead = true } = {}) {
  counter += 1;
  const dir = join(root, `release-${counter}`);
  mkdirSync(join(dir, 'apps/copalibre'), { recursive: true });
  writeFileSync(join(dir, 'apps/copalibre/install.sh'), `#!/bin/sh\necho release ${counter}\n`);
  writeFileSync(
    join(dir, 'apps/copalibre/package.json'),
    JSON.stringify({ name: '@copalibre/copalibre', version: VERSION }),
  );
  git(dir, ['init', '--quiet']);
  git(dir, ['add', '.']);
  git(dir, ['commit', '--quiet', '-m', 'release']);
  if (tagOnHead) git(dir, ['tag', TAG]);
  return dir;
}

test('write-release-manifest takes install.sh from the working directory, not the tooling', () => {
  const release = releaseCheckout();
  const assets = join(root, `assets-${counter}`);
  mkdirSync(assets);
  for (const name of ASSET_NAMES) {
    if (name !== 'install.sh') writeFileSync(join(assets, name), `${name}\n`);
  }
  const result = spawnSync(
    process.execPath,
    [WRM, assets, '--version', VERSION, '--revision', REVISION],
    { cwd: release, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    readFileSync(join(assets, 'install.sh'), 'utf8'),
    readFileSync(join(release, 'apps/copalibre/install.sh'), 'utf8'),
  );
  const manifest = JSON.parse(readFileSync(join(assets, MANIFEST_NAME), 'utf8'));
  const installed = manifest.assets.find((asset) => asset.name === 'install.sh');
  assert.equal(installed.sha256, sha256(readFileSync(join(release, 'apps/copalibre/install.sh'))));
});

test('verify-release-source reads the checkout named by --repo-dir, from any working directory', () => {
  const release = releaseCheckout();
  const elsewhere = join(root, 'elsewhere');
  mkdirSync(elsewhere, { recursive: true });
  const env = {
    ...process.env,
    GITHUB_EVENT_NAME: 'workflow_dispatch',
    GITHUB_REF: 'refs/heads/develop',
  };
  const verify = (args, cwd) =>
    spawnSync(process.execPath, [VERIFY, '--mode', 'repair', ...args], {
      cwd,
      env,
      encoding: 'utf8',
    });

  const named = verify(['--repo-dir', release], elsewhere);
  assert.equal(named.status, 0, named.stderr);
  assert.match(named.stdout, /v2\.0\.0 is the checked-out commit/);

  const byCwd = verify([], release);
  assert.equal(byCwd.status, 0, byCwd.stderr);

  // The tag must name the checkout's HEAD: a later commit on the release checkout is refused.
  writeFileSync(join(release, 'later.txt'), 'later\n');
  git(release, ['add', '.']);
  git(release, ['commit', '--quiet', '-m', 'later']);
  const moved = verify(['--repo-dir', release], elsewhere);
  assert.equal(moved.status, 1);
  assert.match(moved.stderr, /names [0-9a-f]{40}, but the checked-out commit is [0-9a-f]{40}/);
});

test('repair.sh takes the release from the working directory and the tooling from its own tree', () => {
  const release = releaseCheckout();
  const work = join(root, `repair-${counter}`);
  const build = join(work, 'build');
  mkdirSync(build, { recursive: true });
  for (const name of ASSET_NAMES) {
    if (name !== 'install.sh') writeFileSync(join(build, name), `new ${name}\n`);
  }
  // The new build is written with the tooling's install.sh, which differs from the release's.
  writeRelease(build, {
    version: VERSION,
    revision: REVISION,
    installScript: join(TOOLING, 'apps/copalibre/install.sh'),
  });

  const stubs = installStubs(work);
  const attachedDir = join(work, 'stub-state', 'attached');
  mkdirSync(attachedDir, { recursive: true });
  const attached = ASSET_NAMES.filter(
    (name) => !['copalibre.mcpb', 'copalibre-linux-arm64'].includes(name),
  );
  for (const name of attached) {
    const bytes =
      name === 'install.sh'
        ? readFileSync(join(release, 'apps/copalibre/install.sh'))
        : `attached ${name}\n`;
    writeFileSync(join(attachedDir, name), bytes);
  }
  stubs.writeState({
    releases: {
      [TAG]: { isDraft: false, target: git(release, ['rev-parse', 'HEAD']), assets: attached },
    },
    tags: { [TAG]: git(release, ['rev-parse', 'HEAD']) },
    raw: {
      'ghcr.io/sebasoft/copalibre:2.0.0': '{"runtime":"2.0.0"}\n',
      'ghcr.io/sebasoft/copalibre-web:2.0.0': '{"web":"2.0.0"}\n',
    },
    pushRaw: {},
    smithery: 'ok',
  });

  const run = (args) =>
    spawnSync('bash', [REPAIR, ...args], { cwd: release, env: stubs.env(), encoding: 'utf8' });

  const missing = run(['missing', VERSION]);
  assert.equal(missing.status, 0, missing.stderr);
  assert.equal(
    missing.stdout,
    'copalibre-linux-arm64\ncopalibre.mcpb\nrelease-manifest.json\nSHA256SUMS\n',
  );

  const out = join(work, 'out');
  const assembled = run(['assemble', VERSION, build, out]);
  assert.equal(assembled.status, 0, assembled.stderr);
  // The release's install.sh was kept, the manifest records the release's revision, and the
  // registry images were read because the release has no manifest.
  assert.equal(
    readFileSync(join(out, 'install.sh'), 'utf8'),
    readFileSync(join(release, 'apps/copalibre/install.sh'), 'utf8'),
  );
  const manifest = JSON.parse(readFileSync(join(out, MANIFEST_NAME), 'utf8'));
  assert.equal(manifest.revision, git(release, ['rev-parse', 'HEAD']));
  assert.deepEqual(
    manifest.images.map((image) => image.name),
    ['runtime', 'web'],
  );
});
