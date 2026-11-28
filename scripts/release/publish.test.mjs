import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { ASSET_NAMES, writeRelease } from './write-release-manifest.mjs';
import { installStubs } from './test-stubs.mjs';

const PUBLISH = new URL('./publish.sh', import.meta.url).pathname;
const REGISTRY = 'ghcr.io/sebasoft';
const REVISION = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);
const STEPS = ['draft', 'assets', 'images', 'release', 'latest', 'smithery'];

const root = mkdtempSync(join(tmpdir(), 'publish-test-'));
after(() => rmSync(root, { recursive: true, force: true }));

let counter = 0;
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * A complete release directory as release.yml's publish job sees it: every asset, the manifest,
 * SHA256SUMS, and images/ with two archives whose index digests match images.json. Each test gets
 * its own directory, its own git repository (cwd for the dry-run tag check) and its own stubs.
 */
function fixture({ version = '2.0.1', revision = REVISION } = {}) {
  counter += 1;
  const work = join(root, `case-${counter}`);
  const dir = join(work, 'release');
  const images = join(dir, 'images');
  mkdirSync(images, { recursive: true });
  const raw = {
    runtime: `{"schemaVersion":2,"runtime":"${version}"}\n`,
    web: `{"schemaVersion":2,"web":"${version}"}\n`,
  };
  const digest = {
    runtime: `sha256:${sha256(raw.runtime)}`,
    web: `sha256:${sha256(raw.web)}`,
  };
  const artifacts = ['runtime', 'web'].map((target) => {
    const layout = join(work, `${target}-oci`);
    mkdirSync(layout);
    writeFileSync(
      join(layout, 'index.json'),
      JSON.stringify({ schemaVersion: 2, manifests: [{ digest: digest[target] }] }),
    );
    const archive = join(images, `${target}.tar`);
    execFileSync('tar', ['-cf', archive, '-C', layout, 'index.json']);
    return {
      name: target,
      file: `${target}.tar`,
      sha256: sha256(readFileSync(archive)),
      indexDigest: digest[target],
      platforms: 'linux/amd64,linux/arm64',
    };
  });
  const imagesJson = join(images, 'images.json');
  writeFileSync(imagesJson, JSON.stringify({ revision, artifacts }));
  for (const name of ASSET_NAMES) {
    if (name !== 'install.sh') writeFileSync(join(dir, name), `${name} for ${version}\n`);
  }
  const installScript = join(work, 'install.sh');
  writeFileSync(installScript, '#!/bin/sh\necho fixture\n');
  writeRelease(dir, { version, revision, imagesFile: imagesJson, installScript });

  // What the registry will hold after a push of each archive, versioned and latest alike.
  const pushRaw = {};
  for (const [target, repo] of [
    ['runtime', 'copalibre'],
    ['web', 'copalibre-web'],
  ]) {
    for (const tagName of [version, 'latest']) {
      pushRaw[`${REGISTRY}/${repo}:${tagName}`] = raw[target];
    }
  }
  const git = join(work, 'repo');
  mkdirSync(git);
  execFileSync('git', ['init', '--quiet'], { cwd: git });
  execFileSync(
    'git',
    ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--allow-empty', '-m', 'x', '--quiet'],
    { cwd: git },
  );
  return { dir, git, revision, pushRaw, stubs: installStubs(work) };
}

function setState(stubs, patch) {
  stubs.writeState({
    releases: {},
    tags: {},
    raw: {},
    pushRaw: {},
    ...stubs.readState(),
    ...patch,
  });
}

function run(args, { cwd, stubs }) {
  const result = spawnSync('bash', [PUBLISH, ...args], {
    cwd,
    env: stubs.env(),
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

const markers = (stdout) => stdout.split('\n').filter((line) => line.startsWith('==> '));

function firstCall(calls, pattern) {
  const at = calls.findIndex((call) => pattern.test(call));
  assert.ok(at >= 0, `no call matching ${pattern}`);
  return at;
}

test('a stable version runs the six steps in order and moves latest', () => {
  const f = fixture();
  setState(f.stubs, { pushRaw: f.pushRaw, smithery: 'ok' });
  const result = run(['2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    markers(result.stdout),
    STEPS.map((step) => `==> ${step}`),
  );

  const calls = f.stubs.calls();
  const create = firstCall(calls, /^gh release create v2\.0\.1 --draft --target a{40}/);
  const upload = firstCall(calls, /^gh release upload v2\.0\.1 /);
  const push = firstCall(
    calls,
    /^skopeo copy .* docker:\/\/ghcr\.io\/sebasoft\/copalibre:2\.0\.1$/,
  );
  const edit = firstCall(calls, /^gh release edit v2\.0\.1 --draft=false --latest$/);
  const latest = firstCall(
    calls,
    /^skopeo copy .* docker:\/\/ghcr\.io\/sebasoft\/copalibre:latest$/,
  );
  const smithery = firstCall(
    calls,
    /^yarn smithery mcp publish .*copalibre\.mcpb -n SebaSOFT\/copalibre$/,
  );
  assert.ok(create < upload && upload < push && push < edit && edit < latest && latest < smithery);
  assert.ok(
    calls.some((call) => call.includes('--generate-notes') && !call.includes('--prerelease')),
  );
  assert.ok(calls.some((call) => call.endsWith(`copalibre-web:latest`)));
  assert.equal(f.stubs.readState().releases['v2.0.1'].isDraft, false);
});

test('a pre-release runs the same steps and never moves latest', () => {
  const f = fixture({ version: '2.0.1-rc.1' });
  setState(f.stubs, { pushRaw: f.pushRaw });
  const result = run(['2.0.1-rc.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    markers(result.stdout),
    STEPS.map((step) => `==> ${step}`),
  );
  assert.match(result.stdout, /pre-release; latest stays where it is/);
  const calls = f.stubs.calls();
  assert.ok(calls.some((call) => /gh release create v2\.0\.1-rc\.1 .*--prerelease/.test(call)));
  assert.ok(
    calls.some((call) => call === 'gh release edit v2.0.1-rc.1 --draft=false --latest=false'),
    'a pre-release is never the Latest release',
  );
  assert.ok(!calls.some((call) => /:latest\b/.test(call)), 'latest must not be pushed');
});

test('a pre-release does not move latest even when it is newer than every stable tag', () => {
  const f = fixture({ version: '2.0.2-rc.1' });
  setState(f.stubs, { pushRaw: f.pushRaw, tags: { 'v2.0.1': OTHER } });
  const result = run(['2.0.2-rc.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    markers(result.stdout),
    STEPS.map((step) => `==> ${step}`),
  );
  assert.ok(!f.stubs.calls().some((call) => /:latest\b/.test(call)));
});

test('a backport older than a stable tag does not move latest or the Latest release', () => {
  const f = fixture({ version: '1.2.7' });
  setState(f.stubs, { pushRaw: f.pushRaw, tags: { 'v2.0.0': OTHER, 'v1.2.6': OTHER } });
  const result = run(['1.2.7', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    markers(result.stdout),
    STEPS.map((step) => `==> ${step}`),
  );
  assert.match(
    result.stdout,
    /v1\.2\.7 is not the newest stable release; latest stays where it is/,
  );
  const calls = f.stubs.calls();
  assert.ok(
    calls.some((call) => call === 'gh release edit v1.2.7 --draft=false --latest=false'),
    'the backport is published without the Latest mark',
  );
  assert.ok(!calls.some((call) => /:latest\b/.test(call)), 'latest must not be pushed');
  assert.ok(
    calls.some((call) => /^yarn smithery mcp publish /.test(call)),
    'Smithery still runs',
  );
});

test('the newest stable release moves latest and the Latest mark, comparing numeric parts', () => {
  const f = fixture({ version: '1.2.10' });
  // 1.2.9 is below 1.2.10 numerically; a pre-release tag above it does not count as stable.
  setState(f.stubs, {
    pushRaw: f.pushRaw,
    tags: { 'v1.2.9': OTHER, 'v2.0.0-rc.1': OTHER, 'v1.2.5': OTHER },
  });
  const result = run(['1.2.10', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    markers(result.stdout),
    STEPS.map((step) => `==> ${step}`),
  );
  assert.doesNotMatch(result.stdout, /not the newest stable release/);
  const calls = f.stubs.calls();
  assert.ok(calls.some((call) => call === 'gh release edit v1.2.10 --draft=false --latest'));
  assert.ok(
    calls.some((call) =>
      /skopeo copy .* docker:\/\/ghcr\.io\/sebasoft\/copalibre:latest$/.test(call),
    ),
  );
});

test('a re-run on a finished release skips everything except the Smithery re-check', () => {
  const f = fixture();
  setState(f.stubs, { pushRaw: f.pushRaw });
  assert.equal(run(['2.0.1', f.dir], { cwd: f.git, stubs: f.stubs }).status, 0);
  const firstRun = f.stubs.calls().length;

  setState(f.stubs, { smithery: 'already exists' });
  const again = run(['2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /Smithery already has 2\.0\.1/);
  const calls = f.stubs.calls().slice(firstRun);
  for (const forbidden of [
    /gh release create/,
    /gh release upload/,
    /gh release edit/,
    /skopeo copy/,
  ]) {
    assert.ok(!calls.some((call) => forbidden.test(call)), `re-run must not ${forbidden}`);
  }
  assert.match(again.stdout, /same digest/);
});

test('a re-run after the assets and runtime image are done pushes only what is missing', () => {
  const f = fixture();
  const runtimeRef = `${REGISTRY}/copalibre:2.0.1`;
  setState(f.stubs, {
    releases: {
      'v2.0.1': {
        isDraft: true,
        target: REVISION,
        assets: ASSET_NAMES.filter((n) => n !== 'copalibre-windows-x86_64.exe').concat([
          'release-manifest.json',
          'SHA256SUMS',
        ]),
      },
    },
    pushRaw: f.pushRaw,
    raw: { [runtimeRef]: f.pushRaw[runtimeRef] },
  });
  // The attached copies match the directory; the windows binary was never attached.
  const attached = join(dirname(f.stubs.state), 'attached');
  mkdirSync(attached, { recursive: true });
  for (const name of ASSET_NAMES.concat(['release-manifest.json', 'SHA256SUMS'])) {
    if (name !== 'copalibre-windows-x86_64.exe') {
      writeFileSync(join(attached, name), readFileSync(join(f.dir, name)));
    }
  }
  const result = run(['2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  const calls = f.stubs.calls();
  assert.ok(!calls.some((call) => /gh release create/.test(call)), 'the draft is reused');
  assert.deepEqual(
    calls.filter((call) => /gh release upload/.test(call)),
    [`gh release upload v2.0.1 ${join(f.dir, 'copalibre-windows-x86_64.exe')} --clobber`],
  );
  const copies = calls.filter((call) => /skopeo copy/.test(call));
  assert.ok(!copies.some((call) => call.endsWith(runtimeRef)), 'runtime is not pushed twice');
  assert.ok(copies.some((call) => call.endsWith(`${REGISTRY}/copalibre-web:2.0.1`)));
});

test('a foreign draft is deleted and recreated at the commit being published', () => {
  const f = fixture();
  setState(f.stubs, {
    releases: { 'v2.0.1': { isDraft: true, target: OTHER, assets: [] } },
    pushRaw: f.pushRaw,
  });
  const result = run(['2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /deleting the draft v2\.0\.1, which targets b{40}/);
  const calls = f.stubs.calls();
  assert.ok(
    firstCall(calls, /^gh release delete v2\.0\.1 --yes$/) <
      firstCall(calls, /^gh release create v2\.0\.1 --draft --target a{40}/),
  );
});

test('a tag naming another commit is refused before the draft, with no upload or push', () => {
  const f = fixture();
  setState(f.stubs, { pushRaw: f.pushRaw, tags: { 'v2.0.1': OTHER } });
  const result = run(['2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.notEqual(result.status, 0);
  assert.deepEqual(markers(result.stdout), [], 'no step starts');
  assert.match(result.stderr, /names b{40}, not a{40}; refusing/);
  const calls = f.stubs.calls();
  for (const forbidden of [
    /gh release create/,
    /gh release upload/,
    /gh release edit/,
    /skopeo copy/,
    /yarn/,
  ]) {
    assert.ok(!calls.some((call) => forbidden.test(call)), `refused run must not ${forbidden}`);
  }
});

test('--dry-run makes no stub call and prints the commands it would run', () => {
  const f = fixture();
  const result = run(['--dry-run', '2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    markers(result.stdout),
    STEPS.map((step) => `==> ${step}`),
  );
  assert.match(result.stdout, /would run: gh release create v2\.0\.1 --draft --target a{40}/);
  assert.match(result.stdout, /would run: yarn smithery mcp publish .*copalibre\.mcpb/);
  assert.deepEqual(f.stubs.calls(), []);
});

test('--dry-run fails on a missing file, with no stub call', () => {
  const f = fixture();
  rmSync(join(f.dir, 'copalibre-linux-x86_64'));
  const result = run(['--dry-run', '2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /copalibre-linux-x86_64: missing/);
  assert.deepEqual(f.stubs.calls(), []);
});

test('--dry-run fails on a changed asset byte', () => {
  const f = fixture();
  writeFileSync(join(f.dir, 'copalibre.mcpb'), 'changed\n');
  const result = run(['--dry-run', '2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /copalibre\.mcpb: digest differs/);
});

test('--dry-run fails when an archive index digest differs from images.json', () => {
  const f = fixture();
  const imagesFile = join(f.dir, 'images', 'images.json');
  const images = JSON.parse(readFileSync(imagesFile, 'utf8'));
  const sha = `sha256:${'c'.repeat(64)}`;
  images.artifacts[0].indexDigest = sha;
  writeFileSync(imagesFile, JSON.stringify(images));
  const result = run(['--dry-run', '2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.notEqual(result.status, 0);
  assert.match(
    result.stderr,
    /runtime\.tar has index sha256:[0-9a-f]{64}, but images\.json records/,
  );
  assert.deepEqual(f.stubs.calls(), []);
});

test('--dry-run says merging would not release when the tag exists', () => {
  const f = fixture();
  execFileSync('git', ['tag', 'v2.0.1'], { cwd: f.git });
  const result = run(['--dry-run', '2.0.1', f.dir], { cwd: f.git, stubs: f.stubs });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /v2\.0\.1 already exists: merging would not release/);
  assert.ok(!/==> /.test(result.stdout));
  assert.deepEqual(f.stubs.calls(), []);
});
