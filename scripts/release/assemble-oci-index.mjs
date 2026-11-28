#!/usr/bin/env node
/**
 * Merges single-platform OCI archives into one multi-platform OCI layout.
 *
 *   node scripts/release/assemble-oci-index.mjs <out.tar> <input.tar>...
 *
 * Each input is an OCI archive from one `docker buildx build --platform <p>`. Its top-level
 * index.json entry is either an image index (Buildx with attestations: its manifests are taken
 * verbatim, attestation manifests included) or a bare manifest (its platform is read from the
 * image config). The output holds one new image index, amd64 manifests first, then arm64, then
 * the attestation manifests. Its digest is the single entry of index.json. Blobs are
 * content-addressed, so the union of the inputs' blobs is safe.
 *
 * The output tar is written with fixed owner, group and mtime, so the same inputs always give the
 * same bytes. Two inputs claiming the same platform are refused, and so is a blob whose bytes do
 * not hash to its file name.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readdirSync,
  readSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

export const OCI_INDEX = 'application/vnd.oci.image.index.v1+json';
export const OCI_MANIFEST = 'application/vnd.oci.image.manifest.v1+json';
const DOCKER_LIST = 'application/vnd.docker.distribution.manifest.list.v2+json';
const DOCKER_MANIFEST = 'application/vnd.docker.distribution.manifest.v2+json';
const INDEX_TYPES = new Set([OCI_INDEX, DOCKER_LIST]);
const MANIFEST_TYPES = new Set([OCI_MANIFEST, DOCKER_MANIFEST]);
const ATTESTATION_KEY = 'vnd.docker.reference.type';
const PLATFORM_ORDER = ['linux/amd64', 'linux/arm64'];

/**
 * @typedef {{ os: string, architecture: string, variant?: string }} Platform
 * @typedef {{ mediaType?: string, digest: string, size: number, platform?: Platform, annotations?: Record<string, string> }} Descriptor
 * @typedef {{ descriptor: Descriptor, source: string }} Entry
 */

/**
 * @param {Uint8Array} bytes
 * @returns {string} `sha256:<hex>`
 */
export function digestOf(bytes) {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

/** Layers can be hundreds of megabytes, so files are hashed in chunks of this size. */
const CHUNK_BYTES = 1024 * 1024;

/**
 * @param {string} file
 * @returns {string} the file's SHA-256 in hex, read in chunks
 */
export function fileDigestHex(file) {
  const hash = createHash('sha256');
  const chunk = Buffer.allocUnsafe(CHUNK_BYTES);
  const fd = openSync(file, 'r');
  try {
    for (;;) {
      const read = readSync(fd, chunk, 0, CHUNK_BYTES, null);
      if (read === 0) break;
      hash.update(chunk.subarray(0, read));
    }
  } finally {
    closeSync(fd);
  }
  return hash.digest('hex');
}

/**
 * @param {Platform} platform
 * @returns {string} `os/architecture[/variant]`
 */
export function platformString(platform) {
  return [platform.os, platform.architecture, platform.variant].filter(Boolean).join('/');
}

/**
 * @param {Descriptor} descriptor
 * @returns {boolean} true for the attestation manifests Buildx adds beside each image
 */
export function isAttestation(descriptor) {
  return descriptor.annotations?.[ATTESTATION_KEY] === 'attestation-manifest';
}

/**
 * @param {string} layoutDir an unpacked OCI layout
 * @param {string} digest `sha256:<hex>`
 * @returns {Buffer} the blob, verified against its digest
 */
export function readBlob(layoutDir, digest) {
  const hex = /^sha256:([0-9a-f]{64})$/.exec(digest)?.[1];
  if (!hex) throw new Error(`unsupported digest ${digest}`);
  const bytes = readFileSync(join(layoutDir, 'blobs', 'sha256', hex));
  if (digestOf(bytes) !== digest) throw new Error(`blob ${digest} does not match its digest`);
  return bytes;
}

/**
 * @param {string} layoutDir
 * @param {string} digest
 * @returns {any}
 */
function readJsonBlob(layoutDir, digest) {
  return JSON.parse(readBlob(layoutDir, digest).toString('utf8'));
}

/**
 * The platform of a manifest descriptor: its own `platform`, or else the os and architecture of
 * the manifest's image config.
 *
 * @param {Descriptor} descriptor
 * @param {string} layoutDir
 * @returns {Platform}
 */
export function descriptorPlatform(descriptor, layoutDir) {
  if (descriptor.platform) return descriptor.platform;
  if (!MANIFEST_TYPES.has(descriptor.mediaType ?? '')) {
    throw new Error(`${descriptor.digest} names no platform and is not a manifest`);
  }
  const manifest = readJsonBlob(layoutDir, descriptor.digest);
  const config = readJsonBlob(layoutDir, manifest.config.digest);
  const { os, architecture, variant } = config;
  return variant ? { os, architecture, variant } : { os, architecture };
}

/**
 * Reads the image manifests and attestation manifests one archive contributes.
 *
 * @param {string} layoutDir an unpacked OCI layout
 * @param {string} source the archive's name, for error messages
 * @returns {{ images: Entry[], attestations: Entry[] }}
 */
export function collectEntries(layoutDir, source) {
  const top = JSON.parse(readFileSync(join(layoutDir, 'index.json'), 'utf8'));
  const [entry, ...rest] = top.manifests ?? [];
  if (!entry || rest.length > 0) throw new Error(`${source}: index.json must hold one entry`);

  const images = [];
  const attestations = [];
  if (INDEX_TYPES.has(entry.mediaType)) {
    for (const descriptor of readJsonBlob(layoutDir, entry.digest).manifests ?? []) {
      if (isAttestation(descriptor)) {
        attestations.push({ descriptor, source });
      } else {
        const platform = descriptorPlatform(descriptor, layoutDir);
        images.push({ descriptor: { ...descriptor, platform }, source });
      }
    }
  } else if (MANIFEST_TYPES.has(entry.mediaType)) {
    const platform = descriptorPlatform(entry, layoutDir);
    images.push({ descriptor: { ...entry, platform }, source });
  } else {
    throw new Error(`${source}: top-level ${entry.mediaType} is neither an index nor a manifest`);
  }
  return { images, attestations };
}

/**
 * Orders the manifests: image manifests by platform (amd64, arm64, then any other in input
 * order), then the attestation manifests verbatim. Refuses two images that claim one platform.
 *
 * @param {Entry[]} images
 * @param {Entry[]} attestations
 * @returns {Descriptor[]}
 */
export function orderManifests(images, attestations) {
  const claimed = new Map();
  for (const { descriptor, source } of images) {
    const key = platformString(descriptor.platform);
    if (claimed.has(key)) {
      throw new Error(`${claimed.get(key)} and ${source} both claim ${key}`);
    }
    claimed.set(key, source);
  }
  const rank = ({ descriptor }) => {
    const index = PLATFORM_ORDER.indexOf(platformString(descriptor.platform));
    return index === -1 ? PLATFORM_ORDER.length : index;
  };
  // Array.prototype.sort is stable, so equal ranks keep their input order.
  const sorted = [...images].sort((a, b) => rank(a) - rank(b));
  return [...sorted, ...attestations].map(({ descriptor }) => descriptor);
}

/**
 * Copies the blobs of one unpacked layout into the layout being built. Every blob is checked
 * against its file name first, duplicates included: a blob's name is its digest, so bytes that
 * do not hash to it are refused, whether or not another input already supplied that name.
 *
 * @param {string} srcDir an unpacked OCI layout
 * @param {string} outDir the layout being built
 */
function copyBlobs(srcDir, outDir) {
  const from = join(srcDir, 'blobs', 'sha256');
  const to = join(outDir, 'blobs', 'sha256');
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    const source = join(from, name);
    if (fileDigestHex(source) !== name) {
      throw new Error(`blob ${name} does not match its digest`);
    }
    const target = join(to, name);
    // A blob another input already supplied is the same bytes, verified above. Buildx archives
    // store blobs read-only, and the halves share layers (the empty layer at least), so copying
    // over it would fail with EACCES.
    if (existsSync(target)) continue;
    copyFileSync(source, target);
  }
}

/**
 * Builds the output archive from single-platform archives.
 *
 * @param {string} outTar where to write the merged archive
 * @param {string[]} inputs single-platform OCI archives
 */
export function assembleArchives(outTar, inputs) {
  if (inputs.length === 0) throw new Error('at least one input archive is required');
  const work = mkdtempSync(join(tmpdir(), 'assemble-oci-index-'));
  try {
    const images = [];
    const attestations = [];
    const out = join(work, 'layout');
    mkdirSync(out);
    inputs.forEach((archive, index) => {
      const dir = join(work, `input-${index}`);
      mkdirSync(dir);
      execFileSync('tar', ['-xf', resolve(archive), '-C', dir]);
      const entries = collectEntries(dir, basename(archive));
      images.push(...entries.images);
      attestations.push(...entries.attestations);
      copyBlobs(dir, out);
    });

    const manifests = orderManifests(images, attestations);
    const indexBytes = Buffer.from(
      JSON.stringify({ schemaVersion: 2, mediaType: OCI_INDEX, manifests }),
    );
    const indexDigest = digestOf(indexBytes);
    writeFileSync(join(out, 'blobs', 'sha256', indexDigest.slice(7)), indexBytes);
    writeFileSync(
      join(out, 'index.json'),
      JSON.stringify({
        schemaVersion: 2,
        mediaType: OCI_INDEX,
        manifests: [{ mediaType: OCI_INDEX, digest: indexDigest, size: indexBytes.length }],
      }),
    );
    writeFileSync(join(out, 'oci-layout'), JSON.stringify({ imageLayoutVersion: '1.0.0' }));
    execFileSync('tar', [
      '--sort=name',
      '--mtime=@0',
      '--owner=0',
      '--group=0',
      '--numeric-owner',
      '-cf',
      resolve(outTar),
      '-C',
      out,
      'oci-layout',
      'index.json',
      'blobs',
    ]);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [out, ...inputs] = process.argv.slice(2);
  if (!out || inputs.length === 0) {
    process.stderr.write('usage: assemble-oci-index.mjs <out.tar> <input.tar>...\n');
    process.exit(2);
  }
  try {
    assembleArchives(out, inputs);
  } catch (error) {
    process.stderr.write(`assemble-oci-index: ${error.message}\n`);
    process.exit(1);
  }
}
