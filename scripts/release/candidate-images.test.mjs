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

// Stands in for Trivy with the behavior that matters here: for a layout given with --input it
// ignores --platform and scans the first manifest reachable from index.json, following an index
// to its first manifest. The image name and architecture come from the scanned config blob.
// FAILING ("web linux/arm64") exits 1 for that image and architecture, as --exit-code 1 does.
// MISREPORT names an image and platform whose report states the other architecture.
const FAKE_TRIVY = `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
const flag = (name) => args[args.indexOf(name) + 1];
const layout = flag('--input');
const platform = flag('--platform');
const report = flag('--output');
const read = (digest) =>
  JSON.parse(fs.readFileSync(path.join(layout, 'blobs', ...digest.split(':')), 'utf8'));
let doc = read(JSON.parse(fs.readFileSync(path.join(layout, 'index.json'), 'utf8')).manifests[0].digest);
while (doc.manifests) doc = read(doc.manifests[0].digest);
const config = read(doc.config.digest);
const image = config.config.Labels['test.image'];
const scanned = image + ' linux/' + config.architecture;
const other = config.architecture === 'amd64' ? 'arm64' : 'amd64';
const reported = process.env.MISREPORT === image + ' ' + platform ? other : config.architecture;
fs.writeFileSync(report, JSON.stringify({ Metadata: { ImageConfig: { architecture: reported } }, Results: [] }));
process.exit(process.env.FAILING === scanned ? 1 : 0);
`;

const ARCHES = ['amd64', 'arm64'];
const PLATFORMS = 'linux/amd64,linux/arm64';
const REPORTS = [
  'runtime-linux-amd64.trivy.json',
  'runtime-linux-arm64.trivy.json',
  'web-linux-amd64.trivy.json',
  'web-linux-arm64.trivy.json',
];
const MEDIA = {
  index: 'application/vnd.oci.image.index.v1+json',
  manifest: 'application/vnd.oci.image.manifest.v1+json',
  config: 'application/vnd.oci.image.config.v1+json',
  empty: 'application/vnd.oci.empty.v1+json',
};

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * Writes a minimal OCI layout for <image>: one manifest per architecture, an attestation manifest
 * with platform unknown/unknown, and an image index listing them, as buildx writes it.
 * Blobs are content-addressed. Returns the image index digest.
 */
function writeLayout(dir, image, architectures) {
  const blobs = join(dir, 'blobs', 'sha256');
  mkdirSync(blobs, { recursive: true });
  const put = (doc, mediaType) => {
    const bytes = Buffer.from(`${JSON.stringify(doc)}\n`);
    const hex = sha256(bytes);
    writeFileSync(join(blobs, hex), bytes);
    return { mediaType, digest: `sha256:${hex}`, size: bytes.length };
  };
  const empty = put({}, MEDIA.empty);
  const manifests = architectures.map((architecture) => {
    const config = put(
      { architecture, os: 'linux', config: { Labels: { 'test.image': image } } },
      MEDIA.config,
    );
    const manifest = put(
      { schemaVersion: 2, mediaType: MEDIA.manifest, config, layers: [] },
      MEDIA.manifest,
    );
    return { ...manifest, platform: { architecture, os: 'linux' } };
  });
  const attestation = put(
    { schemaVersion: 2, mediaType: MEDIA.manifest, config: empty, layers: [] },
    MEDIA.manifest,
  );
  manifests.push({
    ...attestation,
    annotations: { 'vnd.docker.reference.type': 'attestation-manifest' },
    platform: { architecture: 'unknown', os: 'unknown' },
  });
  const imageIndex = put({ schemaVersion: 2, mediaType: MEDIA.index, manifests }, MEDIA.index);
  writeFileSync(join(dir, 'oci-layout'), JSON.stringify({ imageLayoutVersion: '1.0.0' }));
  writeFileSync(
    join(dir, 'index.json'),
    JSON.stringify({ schemaVersion: 2, manifests: [imageIndex] }),
  );
  return imageIndex.digest;
}

/**
 * Builds the two archives and images.json, then runs the script's scan with the stand-in Trivy.
 * Returns the script's result and the output directory.
 */
function scan(
  name,
  { failing = 'none', misreport = 'none', webArchitectures = ARCHES, stale = [] } = {},
) {
  const dir = join(root, name);
  const bin = join(dir, 'bin');
  const out = join(dir, 'out');
  mkdirSync(bin, { recursive: true });
  mkdirSync(out);
  writeFileSync(join(bin, 'trivy'), FAKE_TRIVY, { mode: 0o755 });
  const artifacts = [
    ['runtime', ARCHES],
    ['web', webArchitectures],
  ].map(([image, architectures]) => {
    const layout = join(dir, `${image}-layout`);
    mkdirSync(layout);
    const indexDigest = writeLayout(layout, image, architectures);
    const archive = join(out, `${image}.tar`);
    execFileSync('tar', ['-cf', archive, '-C', layout, ...readdirSync(layout)]);
    return {
      name: image,
      sha256: sha256(readFileSync(archive)),
      indexDigest,
      platforms: PLATFORMS,
    };
  });
  writeFileSync(join(out, 'images.json'), JSON.stringify({ revision: 'test', artifacts }));
  for (const file of stale)
    writeFileSync(join(out, file), '{"Metadata":{"ImageConfig":{"architecture":"arm64"}}}');
  const result = spawnSync('bash', [SCRIPT, 'scan', out], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}${delimiter}${process.env.PATH}`,
      PLATFORMS,
      FAILING: failing,
      MISREPORT: misreport,
    },
  });
  return { result, out };
}

const reports = (out) => readdirSync(out).filter((file) => file.endsWith('.trivy.json'));
const reportArchitecture = (out, file) =>
  JSON.parse(readFileSync(join(out, file), 'utf8')).Metadata.ImageConfig.architecture;

test('a clean scan passes, and each report names its own architecture', () => {
  const { result, out } = scan('clean');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(reports(out).sort(), REPORTS);
  for (const file of REPORTS) {
    const architecture = file.match(/linux-(amd64|arm64)\.trivy\.json$/)[1];
    assert.equal(reportArchitecture(out, file), architecture, file);
  }
  const [evidence] = JSON.parse(readFileSync(join(out, 'runtime-evidence.json'), 'utf8'));
  assert.equal(evidence.outcome, 'pass');
});

for (const failing of ['runtime linux/amd64', 'web linux/arm64']) {
  test(`an advisory only in ${failing} fails the scan after every image has its report`, () => {
    const { result, out } = scan(failing.replaceAll(/\W/g, '-'), { failing });
    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp(`the scan failed for: ${failing};`));
    assert.deepEqual(reports(out).sort(), REPORTS);
    assert.equal(existsSync(join(out, 'runtime-evidence.json')), false, 'no passing evidence');
  });
}

test('a report that describes another architecture fails its platform and records no evidence', () => {
  const { result, out } = scan('misreport', { misreport: 'web linux/arm64' });
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /web-linux-arm64\.trivy\.json describes amd64 architecture, not arm64/,
  );
  assert.match(result.stderr, /the scan failed for: web linux\/arm64;/);
  assert.deepEqual(reports(out).sort(), REPORTS);
  assert.equal(existsSync(join(out, 'runtime-evidence.json')), false, 'no passing evidence');
});

test('an index without arm64 fails that platform, scans the rest, and removes a stale report', () => {
  const stale = 'web-linux-arm64.trivy.json';
  const { result, out } = scan('no-arm64', { webArchitectures: ['amd64'], stale: [stale] });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /0 manifests of the image index match linux\/arm64, expected one/);
  assert.match(result.stderr, /the scan failed for: web linux\/arm64;/);
  assert.deepEqual(
    reports(out).sort(),
    REPORTS.filter((file) => file !== stale),
  );
  assert.equal(existsSync(join(out, stale)), false, 'a stale report must not pass');
  assert.equal(existsSync(join(out, 'runtime-evidence.json')), false, 'no passing evidence');
});

test('the archives are unchanged by the scan', () => {
  const { out } = scan('unchanged');
  const { artifacts } = JSON.parse(readFileSync(join(out, 'images.json'), 'utf8'));
  for (const { name, sha256: expected } of artifacts) {
    assert.equal(sha256(readFileSync(join(out, `${name}.tar`))), expected, `${name}.tar`);
  }
});
