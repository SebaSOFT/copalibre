import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { assembleArchives, digestOf, OCI_INDEX, OCI_MANIFEST } from './assemble-oci-index.mjs';

const root = mkdtempSync(join(tmpdir(), 'assemble-oci-index-test-'));
after(() => rmSync(root, { recursive: true, force: true }));

const CONFIG_TYPE = 'application/vnd.oci.image.config.v1+json';

/** Writes a JSON or Buffer blob into a layout and returns its descriptor fields. */
function blob(layoutDir, value) {
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(JSON.stringify(value));
  const digest = digestOf(bytes);
  mkdirSync(join(layoutDir, 'blobs', 'sha256'), { recursive: true });
  writeFileSync(join(layoutDir, 'blobs', 'sha256', digest.slice(7)), bytes);
  return { digest, size: bytes.length };
}

function imageManifest(layoutDir, platform, layer) {
  const config = blob(layoutDir, { ...platform, rootfs: { type: 'layers', diff_ids: [] } });
  const layerBlob = blob(layoutDir, Buffer.from(layer));
  const manifest = blob(layoutDir, {
    schemaVersion: 2,
    mediaType: OCI_MANIFEST,
    config: { mediaType: CONFIG_TYPE, ...config },
    layers: [{ mediaType: 'application/vnd.oci.image.layer.v1.tar', ...layerBlob }],
  });
  return { manifest, config };
}

/** One archive from buildx with attestations: a nested index holding amd64 and its attestation. */
function amd64Archive(name) {
  const dir = join(root, name);
  const { manifest } = imageManifest(dir, { os: 'linux', architecture: 'amd64' }, 'amd64 layer');
  const attestationManifest = imageManifest(
    dir,
    { os: 'linux', architecture: 'amd64' },
    'attest',
  ).manifest;
  const attestation = {
    mediaType: OCI_MANIFEST,
    ...attestationManifest,
    platform: { os: 'unknown', architecture: 'unknown' },
    annotations: { 'vnd.docker.reference.type': 'attestation-manifest' },
  };
  const amd64 = {
    mediaType: OCI_MANIFEST,
    ...manifest,
    platform: { os: 'linux', architecture: 'amd64' },
  };
  const nested = blob(dir, {
    schemaVersion: 2,
    mediaType: OCI_INDEX,
    manifests: [amd64, attestation],
  });
  writeFileSync(
    join(dir, 'index.json'),
    JSON.stringify({
      schemaVersion: 2,
      mediaType: OCI_INDEX,
      manifests: [{ mediaType: OCI_INDEX, ...nested }],
    }),
  );
  writeFileSync(join(dir, 'oci-layout'), JSON.stringify({ imageLayoutVersion: '1.0.0' }));
  return { tar: pack(dir), attestation, amd64 };
}

/** One archive from buildx without attestations: a bare arm64 manifest. */
function arm64Archive(name, platform = { os: 'linux', architecture: 'arm64' }) {
  const dir = join(root, name);
  const { manifest } = imageManifest(dir, platform, `${name} layer`);
  writeFileSync(
    join(dir, 'index.json'),
    JSON.stringify({
      schemaVersion: 2,
      mediaType: OCI_INDEX,
      manifests: [{ mediaType: OCI_MANIFEST, ...manifest }],
    }),
  );
  writeFileSync(join(dir, 'oci-layout'), JSON.stringify({ imageLayoutVersion: '1.0.0' }));
  return pack(dir);
}

function pack(dir) {
  // Buildx stores blobs read-only; the fixtures do the same.
  const blobs = join(dir, 'blobs', 'sha256');
  for (const name of readdirSync(blobs)) chmodSync(join(blobs, name), 0o444);
  const tar = `${dir}.tar`;
  execFileSync('tar', ['-cf', tar, '-C', dir, '.']);
  return tar;
}

function unpack(tar, name) {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  execFileSync('tar', ['-xf', tar, '-C', dir]);
  return dir;
}

function readIndex(dir) {
  const top = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
  assert.equal(top.manifests.length, 1);
  const [entry] = top.manifests;
  assert.equal(entry.mediaType, OCI_INDEX);
  const bytes = readFileSync(join(dir, 'blobs', 'sha256', entry.digest.slice(7)));
  assert.equal(digestOf(bytes), entry.digest);
  assert.equal(bytes.length, entry.size);
  return JSON.parse(bytes.toString('utf8'));
}

test('lists amd64 then arm64 and keeps attestations verbatim', () => {
  const amd64 = amd64Archive('amd64-nested');
  const arm64 = arm64Archive('arm64-single');
  const out = join(root, 'merged-a.tar');
  assembleArchives(out, [amd64.tar, arm64]);

  const index = readIndex(unpack(out, 'merged-a'));
  assert.deepEqual(
    index.manifests.map((m) => m.platform ?? { attestation: true }),
    [
      { os: 'linux', architecture: 'amd64' },
      { os: 'linux', architecture: 'arm64' },
      { os: 'unknown', architecture: 'unknown' },
    ],
  );
  assert.deepEqual(index.manifests[0], amd64.amd64);
  assert.deepEqual(index.manifests[2], amd64.attestation);
  assert.equal(index.manifests[1].mediaType, OCI_MANIFEST);
});

test('a second run with the same inputs writes byte-identical archives', () => {
  const amd64 = amd64Archive('amd64-repeat');
  const arm64 = arm64Archive('arm64-repeat');
  const first = join(root, 'repeat-1.tar');
  const second = join(root, 'repeat-2.tar');
  assembleArchives(first, [amd64.tar, arm64]);
  assembleArchives(second, [amd64.tar, arm64]);
  assert.equal(Buffer.compare(readFileSync(first), readFileSync(second)), 0);
});

test('refuses two inputs that claim the same platform', () => {
  const first = arm64Archive('amd64-one', { os: 'linux', architecture: 'amd64' });
  const second = arm64Archive('amd64-two', { os: 'linux', architecture: 'amd64' });
  assert.throws(
    () => assembleArchives(join(root, 'clash.tar'), [first, second]),
    /both claim linux\/amd64/,
  );
});

test('accepts a read-only blob that both inputs contain', () => {
  const amd64Dir = join(root, 'shared-amd64');
  const arm64Dir = join(root, 'shared-arm64');
  // The empty layer every Buildx image carries: the same bytes, so the same blob, in both halves.
  const shared = Buffer.from('shared empty layer');
  for (const [dir, architecture] of [
    [amd64Dir, 'amd64'],
    [arm64Dir, 'arm64'],
  ]) {
    const config = blob(dir, {
      os: 'linux',
      architecture,
      rootfs: { type: 'layers', diff_ids: [] },
    });
    const layer = blob(dir, shared);
    const manifest = blob(dir, {
      schemaVersion: 2,
      mediaType: OCI_MANIFEST,
      config: { mediaType: CONFIG_TYPE, ...config },
      layers: [{ mediaType: 'application/vnd.oci.image.layer.v1.tar', ...layer }],
    });
    writeFileSync(
      join(dir, 'index.json'),
      JSON.stringify({
        schemaVersion: 2,
        mediaType: OCI_INDEX,
        manifests: [{ mediaType: OCI_MANIFEST, ...manifest }],
      }),
    );
    writeFileSync(join(dir, 'oci-layout'), JSON.stringify({ imageLayoutVersion: '1.0.0' }));
  }
  const out = join(root, 'shared.tar');
  assembleArchives(out, [pack(amd64Dir), pack(arm64Dir)]);
  const index = readIndex(unpack(out, 'shared-out'));
  assert.deepEqual(
    index.manifests.map((m) => m.platform.architecture),
    ['amd64', 'arm64'],
  );
});

test('refuses a blob whose bytes do not hash to its name, even at the same size', () => {
  arm64Archive('tamper-base');
  const dir = join(root, 'tamper-base');
  // Same length, different bytes: the file name still names the original layer.
  const layer = join(dir, 'blobs', 'sha256', digestOf(Buffer.from('tamper-base layer')).slice(7));
  chmodSync(layer, 0o644);
  writeFileSync(layer, Buffer.alloc('tamper-base layer'.length, 'x'));
  const tampered = pack(dir);
  assert.throws(
    () => assembleArchives(join(root, 'tampered.tar'), [tampered]),
    /blob [0-9a-f]{64} does not match its digest/,
  );
});

test('refuses a duplicate blob whose bytes differ from the first input at the same size', () => {
  const first = arm64Archive('dup-good');
  // The second input names its layer with the first input's digest, but holds other bytes.
  const dir = join(root, 'dup-evil');
  const { manifest } = imageManifest(dir, { os: 'linux', architecture: 'amd64' }, 'dup-good layer');
  const layer = join(dir, 'blobs', 'sha256', digestOf(Buffer.from('dup-good layer')).slice(7));
  chmodSync(layer, 0o644);
  writeFileSync(layer, 'dup-evil layer');
  writeFileSync(
    join(dir, 'index.json'),
    JSON.stringify({
      schemaVersion: 2,
      mediaType: OCI_INDEX,
      manifests: [{ mediaType: OCI_MANIFEST, ...manifest }],
    }),
  );
  writeFileSync(join(dir, 'oci-layout'), JSON.stringify({ imageLayoutVersion: '1.0.0' }));
  assert.throws(
    () => assembleArchives(join(root, 'dup.tar'), [first, pack(dir)]),
    new RegExp(
      `blob ${digestOf(Buffer.from('dup-good layer')).slice(7)} does not match its digest`,
    ),
  );
});
