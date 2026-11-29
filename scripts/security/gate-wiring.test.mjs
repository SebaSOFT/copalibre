import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

function workflow(name) {
  return parse(readFileSync(new URL(`../../.github/workflows/${name}`, import.meta.url), 'utf8'));
}

/** Every job the given job waits for, directly or through another job. */
function ancestors(jobs, name, seen = new Set()) {
  for (const need of [jobs[name].needs ?? []].flat()) {
    if (!seen.has(need)) {
      seen.add(need);
      ancestors(jobs, need, seen);
    }
  }
  return seen;
}

const PUBLISHES =
  /docker buildx build[^\n]*--push|candidate-images\.sh publish|publish\.sh|git push|gh release (create|upload)|smithery mcp publish/;

test('release blocks on the static security gate before anything is published', () => {
  const jobs = workflow('release.yml').jobs;
  const steps = jobs.prepare.steps;
  const gate = steps.findIndex((step) => /run\.mjs --mode static/.test(step.run ?? ''));
  assert.ok(gate >= 0, 'prepare runs the static gate');
  assert.notEqual(steps[gate]['continue-on-error'], true);
  assert.ok(!steps.some((step) => PUBLISHES.test(step.run ?? '')), 'prepare publishes nothing');
  for (const name of ['artifacts', 'verify', 'publish', 'complete']) {
    assert.ok(ancestors(jobs, name).has('prepare'), `${name} waits for the static gate`);
  }
});

test('release records the full verdict and keeps the reports', () => {
  const steps = workflow('release.yml').jobs.verify.steps;
  assert.ok(steps.some((step) => /run\.mjs --mode release/.test(step.run ?? '')));
  const keep = steps.find((step) => String(step.uses ?? '').startsWith('actions/upload-artifact@'));
  assert.match(String(keep?.with?.path), /security-report/);
  assert.match(String(keep?.if), /!cancelled\(\)/);
  assert.equal(keep?.with?.['retention-days'], 90);
});

test('every pull request runs the static gate, whatever paths changed', () => {
  const job = workflow('ci.yml').jobs['security-static'];
  assert.ok(job, 'ci.yml has a security-static job');
  assert.equal(job.if, undefined, 'no condition can skip it');
  assert.deepEqual([job.needs].flat(), ['install']);
  const runs = job.steps.map((step) => step.run ?? '').join('\n');
  assert.match(runs, /node --test scripts\/security\/\*\.test\.mjs/);
  assert.match(runs, /run\.mjs --mode static/);
});

test('release publishes only the candidate images it built and scanned', () => {
  const jobs = workflow('release.yml').jobs;
  const artifacts = workflow('release-artifacts.yml');
  // Build, assemble and scan live in the reusable producer, in that order.
  const producer = artifacts.jobs['images-assemble'].steps.map((step) => step.run ?? '');
  const assemble = producer.findIndex((run) => /candidate-images\.sh assemble/.test(run));
  const scan = producer.findIndex((run) => /candidate-images\.sh scan/.test(run));
  assert.ok(assemble >= 0 && assemble < scan, 'assemble, then scan');
  assert.ok(
    artifacts.jobs['images-build'].steps.some((step) => /build-platform/.test(step.run ?? '')),
  );
  assert.ok(ancestors(jobs, 'publish').has('artifacts'), 'publish waits for the artifacts');
  assert.ok(ancestors(jobs, 'publish').has('verify'), 'publish waits for the verification');

  // Inside publish: source check, then registry login, then publish.sh. Nothing pushes from a build.
  const steps = jobs.publish.steps;
  const runs = steps.map((step) => step.run ?? '');
  const index = (pattern) => runs.findIndex((run) => pattern.test(run));
  const source = index(/verify-release-source\.mjs --mode new-release/);
  const login = steps.findIndex((step) =>
    String(step.uses ?? '').startsWith('docker/login-action@'),
  );
  const publish = index(/scripts\/release\/publish\.sh/);
  assert.ok(source >= 0 && source < login && login < publish, 'source, then login, then publish');
  assert.ok(!runs.some((run) => /--push\b/.test(run)), 'nothing pushes straight from a build');
  assert.notEqual(steps[publish]['continue-on-error'], true);
});

test('the deployment job probes the installation behind the shipped TLS edge', () => {
  const steps = workflow('ci.yml').jobs['deployment-e2e'].steps;
  const runs = steps.map((step) => step.run ?? '').join('\n');
  assert.match(runs, /deploy\/proxy\/Caddyfile/);
  assert.match(runs, /runtime-probes\.mjs --app-url https:\/\//);
  const probe = steps.find((step) => /runtime-probes\.mjs/.test(step.run ?? ''));
  assert.notEqual(probe['continue-on-error'], true);
});

test('release candidates record the full verdict with the deployment evidence', () => {
  const job = workflow('ci.yml').jobs['security-release'];
  assert.ok(job, 'ci.yml has a security-release job');
  assert.match(String(job.if), /release_candidate == 'true'/);
  assert.ok([job.needs].flat().includes('deployment-e2e'));
  const runs = job.steps.map((step) => step.run ?? '').join('\n');
  assert.match(runs, /run\.mjs --mode release[\s\S]*--runtime-evidence security-runtime/);
});
