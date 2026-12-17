import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./candidate-images.sh', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'candidate-images-test-'));
after(() => rmSync(root, { recursive: true, force: true }));

// Stands in for Trivy: writes its report, and exits 1 for the image and platform named in
// FAILING ("web linux/amd64"), as --exit-code 1 does when the scan finds an advisory.
const FAKE_TRIVY = `#!/bin/sh
while [ "$#" -gt 0 ]; do
  case "$1" in
    --input) image=$(cat "$2/name"); shift ;;
    --platform) platform=$2; shift ;;
    --output) report=$2; shift ;;
  esac
  shift
done
echo '{}' > "$report"
[ "$image $platform" != "$FAILING" ]
`;

/** Scans two small archives with the stand-in and returns the result and its output directory. */
function scan(name, failing) {
  const dir = join(root, name);
  const bin = join(dir, 'bin');
  const out = join(dir, 'out');
  mkdirSync(bin, { recursive: true });
  mkdirSync(out);
  writeFileSync(join(bin, 'trivy'), FAKE_TRIVY, { mode: 0o755 });
  const artifacts = ['runtime', 'web'].map((image) => {
    const layout = join(dir, image);
    mkdirSync(layout);
    writeFileSync(join(layout, 'name'), image);
    const archive = join(out, `${image}.tar`);
    execFileSync('tar', ['-cf', archive, '-C', layout, 'name']);
    const sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex');
    return { name: image, sha256, indexDigest: 'sha256:0', platforms: 'linux/amd64,linux/arm64' };
  });
  writeFileSync(join(out, 'images.json'), JSON.stringify({ revision: 'abc', artifacts }));
  const result = spawnSync('bash', [SCRIPT, 'scan', out], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}${delimiter}${process.env.PATH}`,
      PLATFORMS: 'linux/amd64,linux/arm64',
      FAILING: failing,
    },
  });
  return { result, out };
}

const REPORTS = [
  'runtime-linux-amd64.trivy.json',
  'runtime-linux-arm64.trivy.json',
  'web-linux-amd64.trivy.json',
  'web-linux-arm64.trivy.json',
];
const reports = (out) => readdirSync(out).filter((file) => file.endsWith('.trivy.json'));

test('a clean scan passes and records the evidence', () => {
  const { result, out } = scan('clean', 'none');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(reports(out).sort(), REPORTS);
  const [evidence] = JSON.parse(readFileSync(join(out, 'runtime-evidence.json'), 'utf8'));
  assert.equal(evidence.outcome, 'pass');
});

for (const failing of ['runtime linux/amd64', 'web linux/arm64']) {
  test(`an advisory in ${failing} fails the scan after every image has its report`, () => {
    const { result, out } = scan(failing.replaceAll(/\W/g, '-'), failing);
    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp(`the scan failed for: ${failing};`));
    assert.deepEqual(reports(out).sort(), REPORTS);
    assert.equal(existsSync(join(out, 'runtime-evidence.json')), false, 'no passing evidence');
  });
}
