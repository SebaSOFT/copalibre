/**
 * Runtime peer guard.
 *
 * Some packages ship JavaScript that must run against runtime assets built for one exact version of a
 * peer. `@imgly/background-removal` serves WebAssembly built for one `onnxruntime-web` release and
 * declares that release as an exact peer. Yarn reports an unmet peer as a warning and installs anyway,
 * so a routine dependency bump can break the feature while every build step stays green.
 *
 * This guard reads `yarn.lock` and fails when the locked peer of a listed package does not satisfy the
 * range that package declares. The list is reviewed by hand: the repository has other unmet peers
 * (type packages, build tooling) that do not change runtime behaviour.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import semver from 'semver';
import { parse } from 'yaml';

/** Package → the peer whose locked version must satisfy the package's declared peer range. */
export const RUNTIME_PEERS = Object.freeze({
  '@imgly/background-removal': 'onnxruntime-web',
});

function packageNameOf(descriptor) {
  const at = descriptor.indexOf('@', descriptor.startsWith('@') ? 1 : 0);
  return at === -1 ? descriptor : descriptor.slice(0, at);
}

/** Every locked version of `name`, from the lockfile's entry keys. */
export function lockedEntries(lock, name) {
  const entries = [];
  for (const [key, entry] of Object.entries(lock)) {
    if (key === '__metadata' || typeof entry !== 'object' || entry === null) continue;
    const descriptors = key.split(',').map((part) => part.trim());
    if (descriptors.some((descriptor) => packageNameOf(descriptor) === name)) {
      entries.push(entry);
    }
  }
  return entries;
}

/**
 * Returns one message per broken pair; an empty list means every listed package's peer is satisfied.
 * A listed package that is not in the lockfile is not a failure: it may have been removed on purpose.
 */
export function checkRuntimePeers(lock, peers = RUNTIME_PEERS) {
  const failures = [];
  for (const [name, peer] of Object.entries(peers)) {
    for (const entry of lockedEntries(lock, name)) {
      const range = entry.peerDependencies?.[peer];
      if (range === undefined) {
        failures.push(
          `${name}@${entry.version} no longer declares ${peer} as a peer; review the list`,
        );
        continue;
      }
      const peerVersions = lockedEntries(lock, peer).map((peerEntry) => peerEntry.version);
      if (peerVersions.length === 0) {
        failures.push(`${name}@${entry.version} needs ${peer} ${range}, which is not locked`);
        continue;
      }
      for (const version of peerVersions) {
        if (!semver.satisfies(version, String(range))) {
          failures.push(
            `${name}@${entry.version} needs ${peer} ${range}, but ${peer}@${version} is locked`,
          );
        }
      }
    }
  }
  return failures;
}

/**
 * Companion → the package it must depend on at one exact version (D9 of change 0481). `@lhci/cli`
 * runs Lighthouse through its own pinned copy, so a root bump of `lighthouse` alone would test a
 * different Lighthouse from the one the companion drives.
 */
export const EXACT_COMPANIONS = Object.freeze({
  '@lhci/cli': 'lighthouse',
});

const EXACT_LOCK_RANGE = /^npm:(\d+\.\d+\.\d+)$/;

/** The version a root manifest declares for `name`, or undefined when it declares none. */
function declaredVersion(manifest, name) {
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    if (manifest[field]?.[name] !== undefined) return manifest[field][name];
  }
  return undefined;
}

/**
 * Returns one message per broken companion; an empty list means each companion depends on the
 * exact version the lockfile holds, and the root manifest declares the same version. A companion
 * missing from the lockfile is not a failure, as in checkRuntimePeers.
 *
 * @param {object} lock the parsed yarn.lock
 * @param {{ dependencies?: object, devDependencies?: object, optionalDependencies?: object }} rootManifest
 * @param {Record<string, string>} companions
 * @returns {string[]}
 */
export function checkExactCompanions(lock, rootManifest, companions = EXACT_COMPANIONS) {
  const failures = [];
  for (const [companion, dependency] of Object.entries(companions)) {
    for (const entry of lockedEntries(lock, companion)) {
      const range = entry.dependencies?.[dependency];
      const exact = EXACT_LOCK_RANGE.exec(String(range ?? ''))?.[1];
      if (exact === undefined) {
        failures.push(
          `${companion}@${entry.version} depends on ${dependency} ${range ?? '(nothing)'}, not an exact version`,
        );
        continue;
      }
      const locked = lockedEntries(lock, dependency).map((depEntry) => depEntry.version);
      const distinct = [...new Set(locked)];
      if (distinct.length > 1) {
        failures.push(
          `${dependency} is locked at ${distinct.join(' and ')}; it must be one version`,
        );
      }
      for (const version of distinct) {
        if (version !== exact) {
          failures.push(
            `${dependency} ${version} differs from the ${exact} ${companion}@${entry.version} depends on`,
          );
        }
      }
      const declared = declaredVersion(rootManifest, dependency);
      if (declared !== exact) {
        failures.push(
          `package.json declares ${dependency} ${declared ?? '(nothing)'}, but ${companion}@${entry.version} depends on ${exact}`,
        );
      }
    }
  }
  return failures;
}

export function readLock(path = new URL('../yarn.lock', import.meta.url)) {
  return parse(readFileSync(path, 'utf8'));
}

export function readRootManifest(path = new URL('../package.json', import.meta.url)) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lock = readLock();
  const failures = [
    ...checkRuntimePeers(lock).map((failure) => `Runtime peer mismatch: ${failure}`),
    ...checkExactCompanions(lock, readRootManifest()).map(
      (failure) => `Exact companion mismatch: ${failure}`,
    ),
  ];
  if (failures.length > 0) {
    for (const failure of failures) process.stderr.write(`${failure}\n`);
    process.exit(1);
  }
  process.stdout.write(
    `Runtime peers satisfied: ${Object.keys(RUNTIME_PEERS).length} reviewed package(s); exact companions: ${Object.keys(EXACT_COMPANIONS).length}\n`,
  );
}
