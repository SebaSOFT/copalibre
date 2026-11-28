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
  for (const ref of [
    'refs/heads/develop',
    'refs/heads/feature/release-tooling',
    'refs/tags/v2.0.1',
  ]) {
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

const workflow = (name) =>
  parse(readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8'));

/** The jobs whose steps run the given pattern, by job id, in file order. */
function jobsRunning(jobs, pattern) {
  return Object.entries(jobs)
    .filter(([, job]) => (job.steps ?? []).some((step) => pattern.test(step.run ?? '')))
    .map(([id]) => id);
}

test('no release workflow is triggered by workflow_run', () => {
  for (const name of ['release.yml', 'copalibre-cli-release.yml']) {
    assert.equal(workflow(name).on.workflow_run, undefined, name);
  }
});

test('the repair workflow is dispatch-only, with a required ref', () => {
  const on = workflow('copalibre-cli-release.yml').on;
  assert.deepEqual(Object.keys(on), ['workflow_dispatch']);
  assert.equal(on.workflow_dispatch.inputs.ref.required, true);
});

test('only the publish job runs publish.sh, after the source check and nothing else', () => {
  const jobs = workflow('release.yml').jobs;
  assert.deepEqual(jobsRunning(jobs, /scripts\/release\/publish\.sh/), ['publish']);
  const steps = jobs.publish.steps.map((step) => step.run ?? '');
  const check = steps.findIndex((run) => /verify-release-source\.mjs --mode new-release/.test(run));
  const publish = steps.findIndex((run) => /scripts\/release\/publish\.sh/.test(run));
  assert.ok(check >= 0 && check < publish, 'the source is verified before publishing');
});

test('only the repair publish job runs repair.sh upload, after the repair source check', () => {
  const jobs = workflow('copalibre-cli-release.yml').jobs;
  assert.deepEqual(jobsRunning(jobs, /repair\.sh upload/), ['publish-missing']);
  const steps = jobs['publish-missing'].steps.map((step) => step.run ?? '');
  const check = steps.findIndex((run) => /verify-release-source\.mjs --mode repair/.test(run));
  const upload = steps.findIndex((run) => /repair\.sh upload/.test(run));
  assert.ok(check >= 0 && check < upload, 'the source is verified before uploading');
});

test('publishing jobs are the only ones with write access or the Smithery key', () => {
  for (const [name, publisher] of [
    ['release.yml', 'publish'],
    ['copalibre-cli-release.yml', 'publish-missing'],
  ]) {
    const jobs = workflow(name).jobs;
    for (const [id, job] of Object.entries(jobs)) {
      const writes = job.permissions?.contents === 'write';
      assert.equal(writes, id === publisher, `${name}: ${id} contents write`);
      const holdsKey = JSON.stringify(job).includes('SMITHERY_API_KEY');
      if (holdsKey) assert.equal(id, publisher, `${name}: ${id} holds the Smithery key`);
    }
  }
});

test('every job that runs release tooling checks out this commit as the tooling', () => {
  for (const name of ['release-artifacts.yml', 'copalibre-cli-release.yml']) {
    const jobs = workflow(name).jobs;
    for (const id of jobsRunning(jobs, /\.release-tooling\//)) {
      const tooling = jobs[id].steps.find((step) => step.with?.path === '.release-tooling');
      assert.ok(tooling, `${name}: ${id} checks out the tooling`);
      assert.match(String(tooling.uses), /^actions\/checkout@/, `${name}: ${id}`);
      assert.equal(tooling.with.ref, '${{ github.sha }}', `${name}: ${id} tooling ref`);
      assert.equal(tooling.with['persist-credentials'], false, `${name}: ${id} credentials`);
    }
  }
  const producer = workflow('release-artifacts.yml').jobs;
  assert.deepEqual(jobsRunning(producer, /\.release-tooling\//).sort(), [
    'images-assemble',
    'images-build',
    'manifest',
  ]);
});

test('the publish job checks out without git credentials, since publish.sh authenticates with GH_TOKEN', () => {
  const checkout = workflow('release.yml').jobs.publish.steps.find((step) =>
    String(step.uses ?? '').startsWith('actions/checkout@'),
  );
  assert.ok(checkout, 'publish checks out the repository');
  assert.equal(checkout.with['persist-credentials'], false);
});
