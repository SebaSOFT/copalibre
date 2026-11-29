import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { installStubs } from './test-stubs.mjs';
import { ASSET_NAMES, MANIFEST_NAME, SUMS_NAME, writeRelease } from './write-release-manifest.mjs';

const REPAIR = new URL('./repair.sh', import.meta.url).pathname;
const REPO = new URL('../../', import.meta.url).pathname;
const INSTALL = join(REPO, 'apps/copalibre/install.sh');
const REGISTRY = 'ghcr.io/sebasoft';
const VERSION = '2.0.0';
const TAG = `v${VERSION}`;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const RUNTIME_RAW = '{"schemaVersion":2,"runtime":"2.0.0"}\n';
const WEB_RAW = '{"schemaVersion":2,"web":"2.0.0"}\n';
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim();

const root = mkdtempSync(join(tmpdir(), 'repair-test-'));
after(() => rmSync(root, { recursive: true, force: true }));
let counter = 0;

/**
 * A published release: the attached assets (install.sh always the checkout's copy), a rebuilt
 * directory with every asset (the new build), and stub state for gh, skopeo and yarn.
 */
function fixture({ attached = ASSET_NAMES.slice(0, -2), manifest } = {}) {
  counter += 1;
  const work = join(root, `case-${counter}`);
  const build = join(work, 'build');
  mkdirSync(build, { recursive: true });
  for (const name of ASSET_NAMES) {
    if (name !== 'install.sh') writeFileSync(join(build, name), `new build of ${name}\n`);
  }
  writeRelease(build, { version: VERSION, revision: head, installScript: INSTALL });
  const stubs = installStubs(work);
  const attachedDir = join(dirname(stubs.state), 'attached');
  mkdirSync(attachedDir, { recursive: true });
  for (const name of attached) {
    const bytes = name === 'install.sh' ? readFileSync(INSTALL) : `attached ${name}\n`;
    writeFileSync(join(attachedDir, name), bytes);
  }
  const releaseAssets = [...attached];
  if (manifest) {
    writeFileSync(join(attachedDir, MANIFEST_NAME), manifest);
    releaseAssets.push(MANIFEST_NAME);
  }
  stubs.writeState({
    releases: { [TAG]: { isDraft: false, target: head, assets: releaseAssets } },
    tags: { [TAG]: head },
    // What the registry holds for the versioned images, read when the release has no manifest.
    raw: {
      [`${REGISTRY}/copalibre:${VERSION}`]: RUNTIME_RAW,
      [`${REGISTRY}/copalibre-web:${VERSION}`]: WEB_RAW,
    },
    pushRaw: {},
    smithery: 'ok',
  });
  return { work, build, out: join(work, 'out'), stubs };
}

function repair(args, f) {
  const result = spawnSync('bash', [REPAIR, ...args], {
    cwd: REPO,
    env: f.stubs.env(),
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

test('missing names exactly the assets the release lacks, in manifest order', () => {
  const f = fixture({
    attached: ASSET_NAMES.filter((n) => n !== 'copalibre-macos-arm64' && n !== 'copalibre.mcpb'),
  });
  const result = repair(['missing', VERSION], f);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `copalibre-macos-arm64\ncopalibre.mcpb\n${MANIFEST_NAME}\n${SUMS_NAME}\n`,
  );
});

test('assemble keeps the attached bytes and images, and fills the missing assets from the new build', () => {
  const attached = ASSET_NAMES.filter(
    (n) => n !== 'copalibre-windows-x86_64.exe' && n !== 'copalibre.mcpb',
  );
  const images = [
    {
      name: 'runtime',
      indexDigest: `sha256:${'d'.repeat(64)}`,
      platforms: ['linux/amd64', 'linux/arm64'],
    },
  ];
  const f = fixture({
    attached,
    manifest: JSON.stringify({ version: VERSION, revision: head, images, assets: [] }),
  });
  const result = repair(['assemble', VERSION, f.build, f.out], f);
  assert.equal(result.status, 0, result.stderr);

  const manifest = JSON.parse(readFileSync(join(f.out, MANIFEST_NAME), 'utf8'));
  assert.deepEqual(manifest.images, images, 'the attached images section is kept');
  assert.equal(manifest.revision, head);
  const windows = readFileSync(join(f.out, 'copalibre-windows-x86_64.exe'), 'utf8');
  assert.equal(windows, 'new build of copalibre-windows-x86_64.exe\n');
  const linux = readFileSync(join(f.out, 'copalibre-linux-x86_64'), 'utf8');
  assert.equal(linux, 'attached copalibre-linux-x86_64\n', 'attached bytes are kept');
  assert.equal(
    readFileSync(join(f.out, SUMS_NAME), 'utf8').includes(sha256(Buffer.from(linux))),
    true,
  );
});

test('assemble reads the images from the registry when the release has no manifest', () => {
  const f = fixture({ attached: ASSET_NAMES.slice(0, -2) });
  const runtimeRaw = RUNTIME_RAW;
  const webRaw = WEB_RAW;
  const result = repair(['assemble', VERSION, f.build, f.out], f);
  assert.equal(result.status, 0, result.stderr);
  const manifest = JSON.parse(readFileSync(join(f.out, MANIFEST_NAME), 'utf8'));
  assert.deepEqual(manifest.images, [
    {
      name: 'runtime',
      indexDigest: `sha256:${sha256(Buffer.from(runtimeRaw))}`,
      platforms: ['linux/amd64', 'linux/arm64'],
    },
    {
      name: 'web',
      indexDigest: `sha256:${sha256(Buffer.from(webRaw))}`,
      platforms: ['linux/amd64', 'linux/arm64'],
    },
  ]);
  assert.ok(
    f.stubs
      .calls()
      .some((call) =>
        call.startsWith('skopeo inspect --raw docker://ghcr.io/sebasoft/copalibre:2.0.0'),
      ),
  );
});

test('assemble refuses an attached install.sh that differs from the checkout', () => {
  const f = fixture();
  writeFileSync(join(dirname(f.stubs.state), 'attached', 'install.sh'), '#!/bin/sh\necho other\n');
  const result = repair(['assemble', VERSION, f.build, f.out], f);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /attached install\.sh differs/);
});

test('assemble refuses a missing asset that the new build did not produce', () => {
  const f = fixture({ attached: ASSET_NAMES.slice(0, -2) });
  rmSync(join(f.build, 'copalibre.mcpb'));
  const result = repair(['assemble', VERSION, f.build, f.out], f);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /copalibre\.mcpb is missing from the new build/);
});

test('upload attaches only the missing assets, publishes the bundle, then rewrites the manifest', () => {
  const f = fixture({ attached: ASSET_NAMES.slice(0, -2) });
  assert.equal(repair(['assemble', VERSION, f.build, f.out], f).status, 0);
  const result = repair(['upload', VERSION, f.out, 'copalibre.mcpb'], f);
  assert.equal(result.status, 0, result.stderr);
  const calls = f.stubs.calls();
  const mcpbUpload = calls.findIndex((c) =>
    c.startsWith(`gh release upload ${TAG} ${join(f.out, 'copalibre.mcpb')} --clobber`),
  );
  const smithery = calls.findIndex((c) => c.startsWith('yarn smithery mcp publish'));
  const manifestUpload = calls.findIndex((c) =>
    c.startsWith(`gh release upload ${TAG} ${join(f.out, MANIFEST_NAME)}`),
  );
  assert.ok(mcpbUpload >= 0 && mcpbUpload < smithery && smithery < manifestUpload);
  assert.equal(calls.filter((c) => c.startsWith('gh release upload')).length, 2);
});

test('upload without the bundle never calls Smithery', () => {
  const f = fixture({ attached: ASSET_NAMES.slice(0, -2) });
  assert.equal(repair(['assemble', VERSION, f.build, f.out], f).status, 0);
  const result = repair(['upload', VERSION, f.out, 'copalibre-windows-x86_64.exe'], f);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(!f.stubs.calls().some((c) => c.startsWith('yarn')));
});

test('a Smithery refusal that says already exists counts as done; any other refusal fails', () => {
  const f = fixture({ attached: ASSET_NAMES.slice(0, -2) });
  assert.equal(repair(['assemble', VERSION, f.build, f.out], f).status, 0);
  f.stubs.writeState({ ...f.stubs.readState(), smithery: 'already exists' });
  const again = repair(['upload', VERSION, f.out, 'copalibre.mcpb'], f);
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /Smithery already has 2\.0\.0/);

  f.stubs.writeState({ ...f.stubs.readState(), smithery: 'fail' });
  const failed = repair(['upload', VERSION, f.out, 'copalibre.mcpb'], f);
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /Smithery refused 2\.0\.0/);
});

test('a release made before the manifest existed lacks exactly the manifest and checksum file', () => {
  const f = fixture({ attached: ASSET_NAMES });
  const result = repair(['missing', VERSION], f);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, `${MANIFEST_NAME}\n${SUMS_NAME}\n`);
});

test('assemble and upload attach the manifest and checksum file to a release that has the seven assets', () => {
  const f = fixture({ attached: ASSET_NAMES });
  const assembled = repair(['assemble', VERSION, f.build, f.out], f);
  assert.equal(assembled.status, 0, assembled.stderr);
  const uploaded = repair(['upload', VERSION, f.out, MANIFEST_NAME, SUMS_NAME], f);
  assert.equal(uploaded.status, 0, uploaded.stderr);
  const assets = f.stubs.readState().releases[TAG].assets;
  assert.ok(assets.includes(MANIFEST_NAME));
  assert.ok(assets.includes(SUMS_NAME));
  const manifest = JSON.parse(readFileSync(join(f.out, MANIFEST_NAME), 'utf8'));
  assert.deepEqual(
    manifest.images.map(({ name }) => name),
    ['runtime', 'web'],
    'the images come from the registry',
  );
});
