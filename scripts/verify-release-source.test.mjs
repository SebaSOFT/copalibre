import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';
import { releaseSourceProblems } from './verify-release-source.mjs';

const SHA = 'a'.repeat(40);
const OTHER = 'b'.repeat(40);

/** A new-release run: a push to main of the commit being published, with no tag yet. */
function newRelease(overrides = {}) {
  return {
    mode: 'new-release',
    version: '2.0.1',
    headSha: SHA,
    tagSha: undefined,
    event: 'push',
    ref: 'refs/heads/main',
    githubSha: SHA,
    ...overrides,
  };
}

/** A repair run: a manual dispatch whose tag names the checked-out commit. */
function repair(overrides = {}) {
  return {
    mode: 'repair',
    version: '2.0.0',
    headSha: SHA,
    tagSha: SHA,
    event: 'workflow_dispatch',
    ref: 'refs/heads/develop',
    githubSha: SHA,
    ...overrides,
  };
}

test('new-release: a push to main with no tag yet may publish', () => {
  assert.deepEqual(releaseSourceProblems(newRelease()), []);
});

test('new-release: a re-run after the tag was created may publish the same commit', () => {
  assert.deepEqual(releaseSourceProblems(newRelease({ tagSha: SHA })), []);
});

test('new-release: a manual run on main may publish', () => {
  assert.deepEqual(releaseSourceProblems(newRelease({ event: 'workflow_dispatch' })), []);
});

test('new-release: a tag naming another commit is refused', () => {
  const problems = releaseSourceProblems(newRelease({ tagSha: OTHER }));
  assert.match(problems.join('\n'), /names b{40}, but the checked-out commit is a{40}/);
});

test('new-release: a push or manual run on another branch is refused', () => {
  for (const ref of ['refs/heads/develop', 'refs/heads/change/0481', 'refs/tags/v2.0.1']) {
    for (const event of ['push', 'workflow_dispatch']) {
      const problems = releaseSourceProblems(newRelease({ event, ref }));
      assert.match(problems.join('\n'), /may not publish a new release/, `${event} on ${ref}`);
    }
  }
});

test('new-release: a checkout other than the run commit is refused', () => {
  const problems = releaseSourceProblems(newRelease({ githubSha: OTHER }));
  assert.match(problems.join('\n'), /the run is for b{40}/);
});

test('repair: a manual dispatch on the tagged commit may repair', () => {
  assert.deepEqual(releaseSourceProblems(repair()), []);
});

test('repair: a manual dispatch from another commit with the same version is refused', () => {
  const problems = releaseSourceProblems(repair({ headSha: OTHER }));
  assert.match(problems.join('\n'), /names a{40}, but the checked-out commit is b{40}/);
});

test('repair: a missing tag is refused', () => {
  assert.match(
    releaseSourceProblems(repair({ tagSha: undefined })).join('\n'),
    /does not exist; a repair needs the published release/,
  );
});

test('repair: a push, schedule or any other event is refused', () => {
  for (const event of ['push', 'schedule', 'pull_request', 'workflow_run']) {
    const problems = releaseSourceProblems(repair({ event }));
    assert.match(problems.join('\n'), /may not repair an existing release/, event);
  }
});

test('workflow_run is refused in both modes, even on a successful Release on main', () => {
  assert.notDeepEqual(releaseSourceProblems(newRelease({ event: 'workflow_run' })), []);
  assert.notDeepEqual(releaseSourceProblems(repair({ event: 'workflow_run' })), []);
});

test('an unknown mode, a non-release version or a short SHA is refused', () => {
  assert.notDeepEqual(releaseSourceProblems(newRelease({ mode: 'publish' })), []);
  assert.notDeepEqual(releaseSourceProblems(repair({ version: 'latest' })), []);
  assert.notDeepEqual(releaseSourceProblems(repair({ headSha: 'abc', tagSha: 'abc' })), []);
});
