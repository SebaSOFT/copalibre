#!/usr/bin/env node
/**
 * Checks that the newest stable release is in the upgrade test set (design D8 of change 0481).
 *
 *   node scripts/release/check-upgrade-matrix.mjs
 *
 * The newest stable version is the highest semver tag `v*` that has no pre-release part. It must
 * appear in ci.yml's `jobs.upgrade-e2e.strategy.matrix.from`, which tests upgrades from it, and as
 * a key of RELEASED_COMPOSE_FINGERPRINTS in apps/copalibre/src/released-compose-fingerprints.ts.
 * With no tag the check fails: the checkout needs fetch-depth: 0.
 *
 * The pure check takes its inputs as arguments, so tests need no git and no network.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { compareVersions } from './verify-release-complete.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const STABLE_TAG = /^v(\d+\.\d+\.\d+)$/;

/**
 * @param {string[]} tags tag names, as `git tag --list` prints them
 * @returns {string | null} the newest stable version without its `v`, or null when none exists
 */
export function newestStableFromTags(tags) {
  const versions = tags.map((tag) => STABLE_TAG.exec(tag)?.[1]).filter(Boolean);
  if (versions.length === 0) return null;
  return versions.reduce((newest, next) => (compareVersions(next, newest) > 0 ? next : newest));
}

/**
 * The fingerprint keys of RELEASED_COMPOSE_FINGERPRINTS, read from the source text.
 *
 * @param {string} source the text of released-compose-fingerprints.ts
 * @returns {string[]} the versions, in file order
 */
export function fingerprintVersions(source) {
  const start = source.indexOf('RELEASED_COMPOSE_FINGERPRINTS');
  if (start === -1) return [];
  const end = source.indexOf('};', start);
  const block = source.slice(start, end === -1 ? undefined : end);
  return [...block.matchAll(/^\s*'(\d+\.\d+\.\d+)':\s*'[0-9a-f]{64}',?$/gm)].map(
    (match) => match[1],
  );
}

/**
 * @param {{ tags: string[], matrixFrom: string[], fingerprintSource: string }} input
 * @returns {string[]} problems; empty when the newest stable release is in both places
 */
export function checkUpgradeMatrix({ tags, matrixFrom, fingerprintSource }) {
  const newest = newestStableFromTags(tags);
  if (newest === null) {
    return ['no stable v* tag found; fetch tags: checkout with fetch-depth: 0'];
  }
  const problems = [];
  if (!matrixFrom.includes(newest)) {
    problems.push(`${newest} is missing from ci.yml jobs.upgrade-e2e.strategy.matrix.from`);
  }
  if (!fingerprintVersions(fingerprintSource).includes(newest)) {
    problems.push(
      `${newest} is missing from RELEASED_COMPOSE_FINGERPRINTS in apps/copalibre/src/released-compose-fingerprints.ts`,
    );
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const tags = execFileSync('git', ['tag', '--list', 'v*'], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .map((tag) => tag.trim())
      .filter(Boolean);
    const ci = parse(readFileSync(join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8'));
    const matrixFrom = ci.jobs?.['upgrade-e2e']?.strategy?.matrix?.from ?? [];
    const fingerprintSource = readFileSync(
      join(ROOT, 'apps', 'copalibre', 'src', 'released-compose-fingerprints.ts'),
      'utf8',
    );
    const problems = checkUpgradeMatrix({ tags, matrixFrom, fingerprintSource });
    if (problems.length > 0) {
      for (const problem of problems) process.stderr.write(`Upgrade matrix: ${problem}\n`);
      process.exit(1);
    }
    const newest = newestStableFromTags(tags);
    process.stdout.write(`Upgrade matrix holds the newest stable release, ${newest}.\n`);
  } catch (error) {
    process.stderr.write(`check-upgrade-matrix: ${error.message}\n`);
    process.exit(1);
  }
}
