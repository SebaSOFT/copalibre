#!/usr/bin/env node
/**
 * Checks that one published release is complete (design D7 of change 0481).
 *
 *   node scripts/release/verify-release-complete.mjs --version <v> [--format text|markdown]
 *   node scripts/release/verify-release-complete.mjs --newest
 *
 * The checks: the tag v<v> exists and names the manifest's revision; the Release is published
 * with the pre-release flag its version implies; it holds exactly the expected assets, each with
 * the digest the manifest records; both images are image indexes for linux/amd64 and linux/arm64
 * with the digest the manifest records; and, for the newest stable version, both `latest` refs
 * carry the versioned digests. A release without release-manifest.json is reported with
 * "not recorded" for digests, not as a failure of digests.
 *
 * Asset digests come from the `digest` field of `gh api repos/{owner}/{repo}/releases/tags/v<v>`.
 * An asset without one is downloaded and hashed. Image digests are the SHA-256 of
 * `skopeo inspect --raw docker://<ref>`, the bytes the registry serves for the index.
 *
 * Exit status: 0 when complete, 1 when any check fails, 2 on a usage error. --newest prints the
 * version of the newest non-draft release (pre-releases included) and exits 0.
 *
 * The pure functions take their inputs as arguments, so the tests need no network. The network
 * calls live in fetchInputs, at the edge.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSET_NAMES, MANIFEST_NAME, SUMS_NAME, sha256Hex } from './write-release-manifest.mjs';

export const REGISTRY = 'ghcr.io/sebasoft';

/** The two images of a release: the manifest's name and the repository it is published to. */
export const IMAGES = Object.freeze([
  { name: 'runtime', repo: 'copalibre' },
  { name: 'web', repo: 'copalibre-web' },
]);

export const REQUIRED_PLATFORMS = Object.freeze(['linux/amd64', 'linux/arm64']);

const VERSION = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

/** @param {string} version @returns {boolean} true for a pre-release (a hyphen after the core) */
export function isPrerelease(version) {
  return version.includes('-');
}

/** @returns {string[]} the seven release assets plus the manifest and the checksum file */
export function expectedAssetNames() {
  return [...ASSET_NAMES, MANIFEST_NAME, SUMS_NAME];
}

/**
 * Orders two versions by their numeric core, then pre-release before release. Pre-release
 * identifiers are compared as strings.
 *
 * @param {string} a
 * @param {string} b
 * @returns {number} negative, zero or positive
 */
export function compareVersions(a, b) {
  const left = VERSION.exec(a);
  const right = VERSION.exec(b);
  if (!left) throw new Error(`not a version: ${a}`);
  if (!right) throw new Error(`not a version: ${b}`);
  for (let i = 1; i <= 3; i += 1) {
    const difference = Number(left[i]) - Number(right[i]);
    if (difference !== 0) return difference;
  }
  if (left[4] === right[4]) return 0;
  if (left[4] === undefined) return 1;
  if (right[4] === undefined) return -1;
  return left[4] < right[4] ? -1 : 1;
}

/**
 * @param {{ tagName: string, isPrerelease: boolean }[]} releases from `gh release list --json`
 * @returns {string | null} the newest version, pre-releases included, without its `v`
 */
export function newestVersion(releases) {
  const versions = releases.map((release) => release.tagName.replace(/^v/, ''));
  if (versions.length === 0) return null;
  return versions.reduce((newest, next) => (compareVersions(next, newest) > 0 ? next : newest));
}

/**
 * @param {{ tagName: string, isPrerelease: boolean }[]} releases
 * @returns {string | null} the newest stable version, or null when there is none
 */
export function newestStableVersion(releases) {
  return newestVersion(releases.filter((release) => !release.isPrerelease));
}

/**
 * The platforms an OCI image index lists. Attestation entries (os "unknown") are left out.
 *
 * @param {{ manifests?: { platform?: { os: string, architecture: string } }[] } | null} indexJson
 * @returns {string[] | null} "os/arch" strings, or null when the document is not an index
 */
export function indexPlatforms(indexJson) {
  if (!indexJson || !Array.isArray(indexJson.manifests)) return null;
  return indexJson.manifests
    .map((entry) => entry.platform)
    .filter((platform) => platform && platform.os !== 'unknown')
    .map((platform) => `${platform.os}/${platform.architecture}`);
}

/**
 * @param {string} hex a SHA-256 in the form GitHub reports ("sha256:<hex>") or bare hex
 * @returns {string} the bare hex digest
 */
export function bareHex(hex) {
  return hex.replace(/^sha256:/, '');
}

/**
 * @typedef {object} ReleaseFacts
 * @property {string} version
 * @property {{ draft: boolean, prerelease: boolean, assets: { name: string }[] } | null} release
 *   the Release of v<version>, or null when none exists
 * @property {string | null} tagCommit the commit the tag names, or null when the tag is missing
 * @property {{ version: string, revision: string, images: { name: string, indexDigest: string }[], assets: { name: string, sha256: string }[] } | null} manifest
 *   the parsed release-manifest.json, or null when the release has none
 * @property {Record<string, string>} assetDigests bare SHA-256 hex of each attached asset
 * @property {Record<string, { ref: string, indexDigest: string | null, platforms: string[] | null, error?: string }>} images
 *   per image name, the ref read and what it holds
 * @property {Record<string, { ref: string, indexDigest: string | null, error?: string }> | null} latest
 *   the `latest` refs when the version is the newest stable one, else null
 */

/**
 * Compares the facts of one release with the rules of D7.
 *
 * @param {ReleaseFacts} facts
 * @returns {{ problems: string[], notes: string[] }} problems fail the check; notes do not
 */
export function releaseProblems(facts) {
  const { version, release, tagCommit, manifest, assetDigests, images, latest } = facts;
  const problems = [];
  const notes = [];
  const tag = `v${version}`;

  if (tagCommit === null) {
    problems.push(`tag ${tag} does not exist`);
  } else if (manifest) {
    if (tagCommit !== manifest.revision) {
      problems.push(`tag ${tag} names ${tagCommit}, the manifest records ${manifest.revision}`);
    }
  } else {
    notes.push(`tag ${tag} names ${tagCommit}; the revision is not recorded`);
  }

  if (release === null) {
    problems.push(`release ${tag} does not exist`);
  } else {
    if (release.draft) problems.push(`release ${tag} is still a draft`);
    if (release.prerelease !== isPrerelease(version)) {
      problems.push(
        `release ${tag} has prerelease=${release.prerelease}, expected ${isPrerelease(version)}`,
      );
    }
  }

  if (manifest && manifest.version !== version) {
    problems.push(`${MANIFEST_NAME} is for ${manifest.version}, not ${version}`);
  }

  if (release !== null) {
    const attached = new Set(release.assets.map((asset) => asset.name));
    const expected = expectedAssetNames();
    for (const name of expected) {
      if (!attached.has(name)) problems.push(`missing asset ${name}`);
    }
    for (const name of attached) {
      if (!expected.includes(name)) problems.push(`unexpected asset ${name}`);
    }
    if (manifest) {
      // The manifest cannot record its own digest or SHA256SUMS', so only the seven assets are compared.
      for (const name of ASSET_NAMES) {
        if (!attached.has(name)) continue;
        const recorded = manifest.assets.find((asset) => asset.name === name);
        if (!recorded) {
          problems.push(`${MANIFEST_NAME} does not record ${name}`);
        } else if (assetDigests[name] !== recorded.sha256) {
          problems.push(
            `asset ${name} has digest ${assetDigests[name] ?? 'unknown'}, the manifest records ${recorded.sha256}`,
          );
        }
      }
    } else {
      notes.push(`asset digests not recorded: no ${MANIFEST_NAME} is attached`);
    }
  }

  for (const { name, repo } of IMAGES) {
    const image = images[name];
    if (image.error) {
      problems.push(`${image.ref}: ${image.error}`);
      continue;
    }
    const missing = REQUIRED_PLATFORMS.filter((platform) => !image.platforms?.includes(platform));
    if (image.platforms === null) {
      problems.push(`${image.ref} is not an image index`);
    } else if (missing.length > 0) {
      problems.push(`${image.ref} lacks ${missing.join(', ')}`);
    }
    if (manifest) {
      const recorded = manifest.images.find((entry) => entry.name === name);
      if (!recorded) {
        problems.push(`${MANIFEST_NAME} does not record image ${name}`);
      } else if (image.indexDigest !== recorded.indexDigest) {
        problems.push(
          `${image.ref} has index ${image.indexDigest}, the manifest records ${recorded.indexDigest}`,
        );
      }
    } else {
      notes.push(`${image.ref} digest not recorded: no ${MANIFEST_NAME} is attached`);
    }
    if (latest) {
      const tagged = latest[name];
      if (tagged.error) {
        problems.push(`${tagged.ref}: ${tagged.error}`);
      } else if (tagged.indexDigest !== image.indexDigest) {
        problems.push(
          `${tagged.ref} is on ${tagged.indexDigest}, not on ${image.indexDigest} (${repo}:${version})`,
        );
      }
    }
  }

  return { problems, notes };
}

/**
 * @param {string} version
 * @param {{ problems: string[], notes: string[] }} result
 * @param {'text' | 'markdown'} format
 * @returns {string}
 */
export function formatReport(version, { problems, notes }, format) {
  const tag = `v${version}`;
  const complete = problems.length === 0;
  const title = complete ? `Release ${tag} is complete` : `Release ${tag} is incomplete`;
  const list = (items) => items.map((item) => `- ${item}`).join('\n');
  if (format === 'markdown') {
    const parts = [`## ${title}`];
    if (!complete) parts.push(`The release check failed for ${tag}:\n\n${list(problems)}`);
    if (notes.length > 0) parts.push(`Not recorded:\n\n${list(notes)}`);
    return `${parts.join('\n\n')}\n`;
  }
  const parts = [title];
  if (!complete) parts.push(list(problems));
  if (notes.length > 0) parts.push(`Not recorded:\n${list(notes)}`);
  return `${parts.join('\n')}\n`;
}

/**
 * Runs gh and returns its stdout. A 404 resolves to null, so a missing release or tag is a
 * failed check rather than a crash. Any other failure stops the run.
 *
 * @param {string[]} args
 * @returns {string | null}
 */
function gh(args) {
  try {
    return execFileSync('gh', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    if (String(error.stderr).includes('HTTP 404')) return null;
    throw error;
  }
}

/** @returns {{ tagName: string, isPrerelease: boolean }[]} the published releases, drafts left out */
function listReleases() {
  return JSON.parse(
    gh([
      'release',
      'list',
      '--exclude-drafts',
      '--limit',
      '200',
      '--json',
      'tagName,isPrerelease',
    ]) ?? '[]',
  );
}

/** @returns {unknown} the parsed JSON of bytes, or null when they are not JSON */
function parseJson(bytes) {
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * @param {string} ref
 * @returns {{ indexDigest: string, platforms: string[] | null } | { error: string }}
 */
function inspectRef(ref) {
  let bytes;
  try {
    bytes = execFileSync('skopeo', ['inspect', '--raw', `docker://${ref}`], {
      maxBuffer: 16 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    return { error: `cannot read the ref: ${String(error.stderr ?? error.message).trim()}` };
  }
  return { indexDigest: `sha256:${sha256Hex(bytes)}`, platforms: indexPlatforms(parseJson(bytes)) };
}

/**
 * Gathers every network fact for one version. Each fact is read once.
 *
 * @param {string} version
 * @returns {ReleaseFacts}
 */
export function fetchInputs(version) {
  const tag = `v${version}`;
  const tagJson = gh(['api', `repos/{owner}/{repo}/commits/${tag}`, '--jq', '.sha']);
  const tagCommit = tagJson === null ? null : tagJson.trim();
  const releaseJson = gh(['api', `repos/{owner}/{repo}/releases/tags/${tag}`]);
  const release = releaseJson === null ? null : JSON.parse(releaseJson);

  const scratch = mkdtempSync(join(tmpdir(), 'verify-release-complete-'));
  try {
    const download = (name) => {
      gh(['release', 'download', tag, '--pattern', name, '--dir', scratch, '--clobber']);
      return join(scratch, name);
    };
    const attached = new Set((release?.assets ?? []).map((asset) => asset.name));
    let manifest = null;
    if (attached.has(MANIFEST_NAME)) {
      manifest = JSON.parse(readFileSync(download(MANIFEST_NAME), 'utf8'));
    }

    const assetDigests = {};
    for (const name of expectedAssetNames()) {
      if (!attached.has(name)) continue;
      const asset = release.assets.find((entry) => entry.name === name);
      if (typeof asset.digest === 'string' && asset.digest.startsWith('sha256:')) {
        assetDigests[name] = bareHex(asset.digest);
      } else {
        assetDigests[name] = sha256Hex(readFileSync(download(name)));
      }
    }

    const images = {};
    for (const { name, repo } of IMAGES) {
      const ref = `${REGISTRY}/${repo}:${version}`;
      images[name] = { ref, ...inspectRef(ref) };
    }

    let latest = null;
    if (!isPrerelease(version) && newestStableVersion(listReleases()) === version) {
      latest = {};
      for (const { name, repo } of IMAGES) {
        const ref = `${REGISTRY}/${repo}:latest`;
        latest[name] = { ref, ...inspectRef(ref) };
      }
    }

    return {
      version,
      release,
      tagCommit,
      manifest,
      assetDigests,
      images,
      latest,
    };
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const option = (flag) => {
    const at = args.indexOf(flag);
    return at === -1 ? undefined : args[at + 1];
  };
  try {
    if (args.includes('--newest')) {
      const newest = newestVersion(listReleases());
      if (!newest) {
        process.stderr.write('verify-release-complete: no published release\n');
        process.exit(1);
      }
      process.stdout.write(`${newest}\n`);
      process.exit(0);
    }
    const version = option('--version');
    const format = option('--format') ?? 'text';
    if (!version || !/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(version)) {
      process.stderr.write(
        'usage: verify-release-complete.mjs --version <v> [--format text|markdown]\n       verify-release-complete.mjs --newest\n',
      );
      process.exit(2);
    }
    if (format !== 'text' && format !== 'markdown') {
      process.stderr.write(`verify-release-complete: unknown format ${format}\n`);
      process.exit(2);
    }
    const facts = fetchInputs(version);
    const result = releaseProblems(facts);
    process.stdout.write(formatReport(version, result, format));
    process.exit(result.problems.length === 0 ? 0 : 1);
  } catch (error) {
    process.stderr.write(`verify-release-complete: ${error.message}\n`);
    process.exit(1);
  }
}
