#!/usr/bin/env node
/**
 * Writes or checks the release manifest for one release's artifacts.
 *
 *   node scripts/release/write-release-manifest.mjs <dir> --version <v> --revision <sha> [--images <images.json>] [--install <install.sh>]
 *   node scripts/release/write-release-manifest.mjs --check <dir>
 *
 * Writing copies install.sh into <dir>, then writes release-manifest.json and SHA256SUMS beside the
 * assets. install.sh is the one of the checkout the command runs in (apps/copalibre/install.sh under
 * the working directory), or the file named by --install. The script's own location is never used:
 * release tooling runs from a separate checkout of the workflow's commit, while the assets come
 * from the release's own commit. The asset set is fixed: a missing asset fails. --images names the
 * images.json that candidate-images.sh wrote; its entries are recorded under "images".
 *
 * Checking recomputes every digest and fails on any difference from the manifest or SHA256SUMS.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The release assets, in the order the manifest lists them. */
export const ASSET_NAMES = Object.freeze([
  'install.sh',
  'copalibre-linux-x86_64',
  'copalibre-linux-arm64',
  'copalibre-windows-x86_64.exe',
  'copalibre-macos-x86_64',
  'copalibre-macos-arm64',
  'copalibre.mcpb',
]);

export const MANIFEST_NAME = 'release-manifest.json';
export const SUMS_NAME = 'SHA256SUMS';

/**
 * @param {Uint8Array} bytes
 * @returns {string} lowercase hex SHA-256
 */
export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/**
 * @typedef {{ name: string, sha256: string, size: number }} AssetRecord
 * @typedef {{ name: string, indexDigest: string, platforms: string[] }} ImageRecord
 */

/**
 * Reads every asset in ASSET_NAMES from a directory.
 *
 * @param {string} dir
 * @returns {AssetRecord[]}
 * @throws {Error} naming each missing asset
 */
export function readAssets(dir) {
  const missing = ASSET_NAMES.filter((name) => !existsSync(join(dir, name)));
  if (missing.length > 0) throw new Error(`missing assets: ${missing.join(', ')}`);
  return ASSET_NAMES.map((name) => {
    const bytes = readFileSync(join(dir, name));
    return { name, sha256: sha256Hex(bytes), size: bytes.length };
  });
}

/**
 * @param {{ version: string, revision: string, images: ImageRecord[], assets: AssetRecord[] }} release
 * @returns {object} the release-manifest.json document
 */
export function buildManifest({ version, revision, images, assets }) {
  return { version, revision, images, assets };
}

/**
 * @param {AssetRecord[]} assets
 * @returns {string} SHA256SUMS in `sha256sum` format
 */
export function sha256sumsText(assets) {
  return assets.map(({ name, sha256 }) => `${sha256}  ${name}\n`).join('');
}

/**
 * Converts candidate-images.sh's images.json into manifest image records.
 *
 * @param {{ artifacts: { name: string, indexDigest: string, platforms: string }[] }} imagesJson
 * @returns {ImageRecord[]}
 */
export function imageRecords(imagesJson) {
  return imagesJson.artifacts.map(({ name, indexDigest, platforms }) => ({
    name,
    indexDigest,
    platforms: platforms.split(','),
  }));
}

/**
 * Compares a directory with its manifest and SHA256SUMS.
 *
 * @param {string} dir
 * @returns {string[]} problems; empty when the directory matches
 */
export function checkProblems(dir) {
  const problems = [];
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(join(dir, MANIFEST_NAME), 'utf8'));
  } catch (error) {
    return [`${MANIFEST_NAME}: ${error.message}`];
  }
  const recorded = manifest.assets ?? [];
  const names = recorded.map((asset) => asset.name);
  if (names.join('\n') !== ASSET_NAMES.join('\n')) {
    problems.push(`${MANIFEST_NAME} does not list exactly the release assets`);
  }
  for (const asset of recorded) {
    const path = join(dir, asset.name);
    if (!existsSync(path)) {
      problems.push(`${asset.name}: missing`);
      continue;
    }
    const bytes = readFileSync(path);
    if (sha256Hex(bytes) !== asset.sha256) problems.push(`${asset.name}: digest differs`);
    if (bytes.length !== asset.size) problems.push(`${asset.name}: size differs`);
  }
  let sums;
  try {
    sums = readFileSync(join(dir, SUMS_NAME), 'utf8');
  } catch (error) {
    return [...problems, `${SUMS_NAME}: ${error.message}`];
  }
  if (sums !== sha256sumsText(recorded))
    problems.push(`${SUMS_NAME} differs from ${MANIFEST_NAME}`);
  return problems;
}

/**
 * @param {string} dir the directory holding the assets
 * @param {{ version: string, revision: string, imagesFile?: string, installScript: string }} options
 */
export function writeRelease(dir, { version, revision, imagesFile, installScript }) {
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error(`bad version ${version}`);
  if (!/^[0-9a-f]{40}$/.test(revision)) throw new Error('revision must be a 40-hex commit SHA');
  copyFileSync(installScript, join(dir, 'install.sh'));
  const assets = readAssets(dir);
  const images = imagesFile ? imageRecords(JSON.parse(readFileSync(imagesFile, 'utf8'))) : [];
  writeFileSync(
    join(dir, MANIFEST_NAME),
    `${JSON.stringify(buildManifest({ version, revision, images, assets }), null, 2)}\n`,
  );
  writeFileSync(join(dir, SUMS_NAME), sha256sumsText(assets));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  try {
    if (args[0] === '--check') {
      if (!args[1]) {
        process.stderr.write('usage: write-release-manifest.mjs --check <dir>\n');
        process.exit(2);
      }
      const problems = checkProblems(args[1]);
      if (problems.length > 0) {
        for (const problem of problems) process.stderr.write(`${problem}\n`);
        process.exit(1);
      }
      process.stdout.write('Release manifest matches the assets.\n');
    } else {
      const [dir, ...rest] = args;
      const option = (flag) => {
        const at = rest.indexOf(flag);
        return at === -1 ? undefined : rest[at + 1];
      };
      const version = option('--version');
      const revision = option('--revision');
      if (!dir || !version || !revision) {
        process.stderr.write(
          'usage: write-release-manifest.mjs <dir> --version <v> --revision <sha> [--images <file>] [--install <file>]\n',
        );
        process.exit(2);
      }
      writeRelease(dir, {
        version,
        revision,
        imagesFile: option('--images'),
        installScript: option('--install') ?? join(process.cwd(), 'apps/copalibre/install.sh'),
      });
    }
  } catch (error) {
    process.stderr.write(`write-release-manifest: ${error.message}\n`);
    process.exit(1);
  }
}
