import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkExactCompanions,
  checkRuntimePeers,
  readLock,
  readRootManifest,
} from './check-runtime-peers.mjs';

function lockWith(runtimeVersion, peerRange = '1.21.0') {
  return {
    __metadata: { version: 8 },
    '@imgly/background-removal@npm:1.7.0': {
      version: '1.7.0',
      peerDependencies: { 'onnxruntime-web': peerRange },
    },
    [`onnxruntime-web@npm:${runtimeVersion}`]: { version: runtimeVersion },
  };
}

/** A lock where @lhci/cli@0.15.1 depends on lighthouse exactly `pinned`, and lighthouse is `locked`. */
function companionLock({ pinned = 'npm:12.6.1', locked = '12.6.1' } = {}) {
  return {
    __metadata: { version: 8 },
    '@lhci/cli@npm:0.15.1': { version: '0.15.1', dependencies: { lighthouse: pinned } },
    [`lighthouse@npm:${locked}`]: { version: locked },
  };
}

const rootWith = (lighthouse) => ({ devDependencies: { lighthouse, '@lhci/cli': '0.15.1' } });

test('the repository lockfile satisfies every reviewed runtime peer', () => {
  assert.deepEqual(checkRuntimePeers(readLock()), []);
});

test('a runtime bump outside the declared peer range names both packages, both versions and the range', () => {
  const failures = checkRuntimePeers(lockWith('1.30.0'));
  assert.equal(failures.length, 1);
  assert.match(failures[0], /@imgly\/background-removal@1\.7\.0/);
  assert.match(failures[0], /onnxruntime-web 1\.21\.0/);
  assert.match(failures[0], /onnxruntime-web@1\.30\.0 is locked/);
});

test('a matching pair passes', () => {
  assert.deepEqual(checkRuntimePeers(lockWith('1.21.0')), []);
});

test('a second locked copy of the runtime is checked too', () => {
  const lock = { ...lockWith('1.21.0'), 'onnxruntime-web@npm:1.30.0': { version: '1.30.0' } };
  assert.equal(checkRuntimePeers(lock).length, 1);
});

test('a package that stops declaring its peer asks for a review instead of passing silently', () => {
  const lock = lockWith('1.21.0');
  delete lock['@imgly/background-removal@npm:1.7.0'].peerDependencies;
  assert.match(checkRuntimePeers(lock)[0], /no longer declares onnxruntime-web/);
});

test('the repository holds the exact companion pair at one version (D9)', () => {
  assert.deepEqual(checkExactCompanions(readLock(), readRootManifest()), []);
});

test('a companion pinned to the same lighthouse as the root passes', () => {
  assert.deepEqual(checkExactCompanions(companionLock(), rootWith('12.6.1')), []);
});

test('a root lighthouse that differs from the companion names both versions', () => {
  const failures = checkExactCompanions(companionLock(), rootWith('12.8.2'));
  assert.equal(failures.length, 1);
  assert.match(
    failures[0],
    /package\.json declares lighthouse 12\.8\.2, but @lhci\/cli@0\.15\.1 depends on 12\.6\.1/,
  );
});

test('a lighthouse bumped alone in the lockfile names both versions', () => {
  const failures = checkExactCompanions(companionLock({ locked: '12.8.2' }), rootWith('12.6.1'));
  assert.ok(
    failures.includes('lighthouse 12.8.2 differs from the 12.6.1 @lhci/cli@0.15.1 depends on'),
    failures.join('\n'),
  );
});

test('a companion locked against two lighthouse versions fails', () => {
  const lock = { ...companionLock(), 'lighthouse@npm:12.8.2': { version: '12.8.2' } };
  const failures = checkExactCompanions(lock, rootWith('12.6.1'));
  assert.ok(
    failures.some((failure) => /lighthouse is locked at 12\.6\.1 and 12\.8\.2/.test(failure)),
  );
});

test('a companion whose lighthouse dependency is a range, not an exact version, fails', () => {
  const failures = checkExactCompanions(
    companionLock({ pinned: 'npm:^12.6.1' }),
    rootWith('12.6.1'),
  );
  assert.equal(failures.length, 1);
  assert.match(failures[0], /depends on lighthouse npm:\^12\.6\.1, not an exact version/);
});

test('a companion that is not in the lockfile is not a failure', () => {
  const lock = { __metadata: { version: 8 } };
  assert.deepEqual(checkExactCompanions(lock, rootWith('12.6.1')), []);
});
