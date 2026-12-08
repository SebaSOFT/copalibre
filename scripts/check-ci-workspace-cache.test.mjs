import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

const REPO_ROOT = new URL('../', import.meta.url).pathname;

const PINNED_ACTION_SHAS = new Map([
  ['actions/setup-node', '8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce'],
  ['actions/cache', '55cc8345863c7cc4c66a329aec7e433d2d1c52a9'],
]);

function loadYaml(relativePath) {
  return parse(readFileSync(join(REPO_ROOT, relativePath), 'utf8'));
}

test('.yarnrc.yml configures Yarn HTTP retry and timeout hardening', () => {
  const yarnrc = loadYaml('.yarnrc.yml');
  assert.equal(typeof yarnrc.httpRetry, 'number');
  assert.ok(yarnrc.httpRetry >= 3, `Expected httpRetry >= 3, got ${yarnrc.httpRetry}`);
  assert.equal(typeof yarnrc.httpTimeout, 'number');
  assert.ok(
    yarnrc.httpTimeout >= 60000,
    `Expected httpTimeout >= 60000, got ${yarnrc.httpTimeout}`,
  );
});

test('.github/actions/setup-workspace/action.yml pins SHAs, caches node_modules, and guards immutable install', () => {
  const action = loadYaml('.github/actions/setup-workspace/action.yml');
  assert.equal(action.runs?.using, 'composite');

  const steps = action.runs?.steps ?? [];
  assert.ok(steps.length >= 4, 'setup-workspace must define corepack, setup-node, cache, install');

  const corepackIndex = steps.findIndex(
    (step) => String(step.run ?? '').trim() === 'corepack enable',
  );
  const setupNodeIndex = steps.findIndex((step) =>
    String(step.uses ?? '').startsWith('actions/setup-node@'),
  );
  const cacheIndex = steps.findIndex((step) =>
    String(step.uses ?? '').startsWith('actions/cache@'),
  );
  const installIndex = steps.findIndex((step) =>
    String(step.run ?? '').includes('yarn install --immutable'),
  );

  assert.ok(corepackIndex >= 0, 'setup-workspace must run corepack enable');
  assert.ok(setupNodeIndex > corepackIndex, 'setup-node must run after corepack enable');
  assert.ok(cacheIndex > setupNodeIndex, 'actions/cache must run after setup-node');
  assert.ok(installIndex > cacheIndex, 'yarn install --immutable must run after actions/cache');

  for (const step of steps) {
    if (typeof step.uses !== 'string') continue;
    const [actionName, ref] = step.uses.split('@');
    assert.match(
      ref ?? '',
      /^[0-9a-f]{40}$/,
      `setup-workspace: ${step.uses} must be pinned to a 40-char commit SHA`,
    );
    const expectedSha = PINNED_ACTION_SHAS.get(actionName);
    if (expectedSha) {
      assert.equal(
        ref,
        expectedSha,
        `setup-workspace: ${actionName} must use pinned SHA ${expectedSha}`,
      );
    }
  }

  const setupNodeStep = steps[setupNodeIndex];
  assert.ok(setupNodeStep.id, 'setup-node step must declare an id');
  assert.equal(setupNodeStep.with?.['node-version'], 26);
  assert.equal(setupNodeStep.with?.cache, 'yarn');

  const cacheStep = steps[cacheIndex];
  assert.ok(cacheStep.id, 'node_modules cache step must declare an id');
  const cachePaths = String(cacheStep.with?.path ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  for (const requiredPath of ['node_modules', 'apps/*/node_modules', 'packages/*/node_modules']) {
    assert.ok(
      cachePaths.includes(requiredPath),
      `setup-workspace cache path must include ${requiredPath}`,
    );
  }

  const cacheKey = String(cacheStep.with?.key ?? '');
  for (const requiredToken of [
    'runner.os',
    `steps.${setupNodeStep.id}.outputs.node-version`,
    'yarn.lock',
    'package.json',
    'apps/*/package.json',
    'packages/*/package.json',
    '.yarn/patches/**',
  ]) {
    assert.ok(
      cacheKey.includes(requiredToken),
      `setup-workspace cache key must include ${requiredToken}`,
    );
  }

  const installStep = steps[installIndex];
  assert.match(
    String(installStep.if ?? ''),
    new RegExp(`steps\\.${cacheStep.id}\\.outputs\\.cache-hit\\s*!=\\s*'true'`),
    'yarn install --immutable must be guarded on cache miss',
  );
});

test('.github/workflows/ci.yml uses ./.github/actions/setup-workspace with zero raw yarn install --immutable steps', () => {
  const ci = loadYaml('.github/workflows/ci.yml');
  const jobs = ci.jobs ?? {};

  let setupWorkspaceCount = 0;
  for (const [jobId, job] of Object.entries(jobs)) {
    const steps = job.steps ?? [];
    for (const step of steps) {
      assert.doesNotMatch(
        String(step.run ?? ''),
        /\byarn install --immutable\b/,
        `ci.yml ${jobId}: must not run raw yarn install --immutable outside setup-workspace`,
      );
    }

    const setupIdx = steps.findIndex((step) => step.uses === './.github/actions/setup-workspace');
    if (setupIdx >= 0) {
      setupWorkspaceCount += 1;
      const checkoutIdx = steps.findIndex((step) =>
        String(step.uses ?? '').startsWith('actions/checkout@'),
      );
      assert.ok(
        checkoutIdx >= 0 && setupIdx > checkoutIdx,
        `ci.yml ${jobId}: ./.github/actions/setup-workspace must run after actions/checkout`,
      );
    }
  }

  assert.equal(
    setupWorkspaceCount,
    23,
    `Expected 23 jobs in ci.yml using ./.github/actions/setup-workspace, got ${setupWorkspaceCount}`,
  );

  const installSteps = jobs.install?.steps ?? [];
  assert.ok(
    installSteps.some((step) =>
      String(step.run ?? '').includes('node --test scripts/check-ci-workspace-cache.test.mjs'),
    ),
    'ci.yml install job must run scripts/check-ci-workspace-cache.test.mjs',
  );
});
