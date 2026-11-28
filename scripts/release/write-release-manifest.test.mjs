import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import {
  ASSET_NAMES,
  checkProblems,
  MANIFEST_NAME,
  SUMS_NAME,
  writeRelease,
} from './write-release-manifest.mjs';

const REVISION = 'a'.repeat(40);
const root = mkdtempSync(join(tmpdir(), 'write-release-manifest-test-'));
after(() => rmSync(root, { recursive: true, force: true }));

let counter = 0;

/** A fixture directory with every asset, a fixture install script and an images.json. */
function fixture({ omit } = {}) {
  counter += 1;
  const dir = join(root, `release-${counter}`);
  mkdirSync(dir);
  const installScript = join(root, `install-${counter}.sh`);
  writeFileSync(installScript, `#!/bin/sh\necho fixture ${counter}\n`);
  for (const name of ASSET_NAMES) {
    if (name === 'install.sh' || name === omit) continue;
    writeFileSync(join(dir, name), `${name} bytes ${counter}\n`);
  }
  const imagesFile = join(root, `images-${counter}.json`);
  writeFileSync(
    imagesFile,
    JSON.stringify({
      revision: REVISION,
      artifacts: [
        {
          name: 'runtime',
          file: 'runtime.tar',
          sha256: 'b'.repeat(64),
          indexDigest: `sha256:${'c'.repeat(64)}`,
          platforms: 'linux/amd64,linux/arm64',
        },
      ],
    }),
  );
  return { dir, installScript, imagesFile };
}

function write(options) {
  const { dir, installScript, imagesFile } = options;
  writeRelease(dir, {
    version: '2.0.1',
    revision: REVISION,
    imagesFile,
    installScript,
  });
  return dir;
}

test('the asset set is exactly the seven release assets', () => {
  assert.deepEqual(ASSET_NAMES, [
    'install.sh',
    'copalibre-linux-x86_64',
    'copalibre-linux-arm64',
    'copalibre-windows-x86_64.exe',
    'copalibre-macos-x86_64',
    'copalibre-macos-arm64',
    'copalibre.mcpb',
  ]);
  const dir = write(fixture());
  const manifest = JSON.parse(readFileSync(join(dir, MANIFEST_NAME), 'utf8'));
  assert.deepEqual(
    manifest.assets.map((asset) => asset.name),
    ASSET_NAMES,
  );
  assert.equal(manifest.version, '2.0.1');
  assert.equal(manifest.revision, REVISION);
  assert.deepEqual(manifest.images, [
    {
      name: 'runtime',
      indexDigest: `sha256:${'c'.repeat(64)}`,
      platforms: ['linux/amd64', 'linux/arm64'],
    },
  ]);
  assert.deepEqual(checkProblems(dir), []);
});

test('a missing asset fails the write and names it', () => {
  const options = fixture({ omit: 'copalibre.mcpb' });
  assert.throws(() => write(options), /missing assets: copalibre\.mcpb/);
});

test('a changed byte fails --check', () => {
  const dir = write(fixture());
  writeFileSync(join(dir, 'copalibre-linux-x86_64'), 'tampered\n');
  const problems = checkProblems(dir);
  assert.ok(problems.includes('copalibre-linux-x86_64: digest differs'), problems.join('\n'));
  assert.ok(problems.includes('copalibre-linux-x86_64: size differs'), problems.join('\n'));
});

test('SHA256SUMS passes sha256sum -c in the fixture directory', () => {
  const dir = write(fixture());
  const output = execFileSync('sha256sum', ['-c', SUMS_NAME], { cwd: dir, encoding: 'utf8' });
  assert.equal(output.trim().split('\n').length, ASSET_NAMES.length);
  assert.match(output, /copalibre\.mcpb: OK/);
  assert.equal(
    readFileSync(join(dir, SUMS_NAME), 'utf8').split('\n').length,
    ASSET_NAMES.length + 1,
  );
});
