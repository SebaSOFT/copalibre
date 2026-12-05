import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

const REPO_ROOT = new URL('../', import.meta.url).pathname;

const PINNED_ACTION_SHAS = new Map([
  ['actions/checkout', '3d3c42e5aac5ba805825da76410c181273ba90b1'],
  ['actions/setup-node', '949feb2413d6458794dcd2491c4babbbce0c15c1'],
  ['actions/cache', '55cc8345863c7cc4c66a329aec7e433d2d1c52a9'],
  ['actions/upload-artifact', 'cf430e030ddbb5b0abf93d22962f4752f3646cd9'],
  ['actions/download-artifact', '9000827ccba6bdab643e8b6fd33ac0654aef8333'],
]);

function loadWorkflow(name) {
  return parse(readFileSync(join(REPO_ROOT, '.github', 'workflows', name), 'utf8'));
}

function discoverWorkspaceClosure(rootWorkspaceName) {
  const packages = new Map();
  for (const group of ['apps', 'packages']) {
    const groupDir = join(REPO_ROOT, group);
    for (const entry of readdirSync(groupDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const manifestPath = join(groupDir, entry.name, 'package.json');
      if (!existsSync(manifestPath)) continue;
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      packages.set(manifest.name, { dir: `${group}/${entry.name}`, manifest });
    }
  }

  const visited = new Set();
  const queue = [rootWorkspaceName];
  while (queue.length > 0) {
    const current = queue.shift();
    if (visited.has(current)) continue;
    visited.add(current);
    const entry = packages.get(current);
    assert.ok(entry, `Missing workspace manifest for ${current}`);
    const allDeps = {
      ...(entry.manifest.dependencies ?? {}),
      ...(entry.manifest.devDependencies ?? {}),
      ...(entry.manifest.peerDependencies ?? {}),
      ...(entry.manifest.optionalDependencies ?? {}),
    };
    for (const [depName, depVersion] of Object.entries(allDeps)) {
      if (typeof depVersion === 'string' && depVersion.startsWith('workspace:')) {
        if (!visited.has(depName)) queue.push(depName);
      }
    }
  }

  return [...visited].map((name) => packages.get(name).dir).sort();
}

function assertPinnedActions(workflowName, workflow) {
  for (const [jobId, job] of Object.entries(workflow.jobs ?? {})) {
    for (const step of job.steps ?? []) {
      if (typeof step.uses !== 'string') continue;
      const [actionName, ref] = step.uses.split('@');
      assert.match(
        ref ?? '',
        /^[0-9a-f]{40}$/,
        `${workflowName} ${jobId}: ${step.uses} must be pinned to a 40-char commit SHA`,
      );
      const expectedSha = PINNED_ACTION_SHAS.get(actionName);
      if (expectedSha) {
        assert.equal(
          ref,
          expectedSha,
          `${workflowName} ${jobId}: ${actionName} must use pinned SHA ${expectedSha}`,
        );
      }
    }
  }
}

function assertCliBundleJob(workflowName, workflow) {
  const bundleJob = workflow.jobs?.['cli-bundle'];
  assert.ok(bundleJob, `${workflowName} must define a cli-bundle job`);
  assert.equal(bundleJob['runs-on'], 'ubuntu-latest');
  assert.equal(typeof bundleJob['timeout-minutes'], 'number');

  const steps = bundleJob.steps ?? [];
  const nodeModulesCache = steps.find(
    (step) =>
      String(step.uses ?? '').startsWith('actions/cache@') && step.with?.path === 'node_modules',
  );
  assert.ok(nodeModulesCache, `${workflowName} cli-bundle must cache node_modules`);

  const focusStep = steps.find((step) =>
    String(step.run ?? '').includes('yarn workspaces focus @copalibre/copalibre'),
  );
  assert.ok(
    focusStep,
    `${workflowName} cli-bundle must run yarn workspaces focus @copalibre/copalibre`,
  );
  assert.match(String(focusStep.if ?? ''), /cache-hit != 'true'/);

  const runs = steps.map((step) => step.run ?? '').join('\n');
  assert.doesNotMatch(runs, /yarn install --immutable/);
  assert.match(runs, /yarn workspace @copalibre\/copalibre run build\b/);
  assert.match(runs, /yarn workspace @copalibre\/copalibre run bundle\b/);
  assert.ok(
    steps.some((step) => String(step.uses ?? '').startsWith('actions/upload-artifact@')),
    `${workflowName} cli-bundle must upload the compiled bundle artifact`,
  );
}

function assertDownstreamCliJob(workflowName, jobId, job, { expectNodeSeaCache }) {
  assert.ok(job, `${workflowName} must define job ${jobId}`);
  const needs = [job.needs ?? []].flat();
  assert.ok(needs.includes('cli-bundle'), `${workflowName} ${jobId} must need cli-bundle`);

  const steps = job.steps ?? [];
  const nodeModulesCache = steps.find(
    (step) =>
      String(step.uses ?? '').startsWith('actions/cache@') && step.with?.path === 'node_modules',
  );
  assert.ok(nodeModulesCache, `${workflowName} ${jobId} must cache node_modules`);

  const focusStep = steps.find((step) =>
    String(step.run ?? '').includes('yarn workspaces focus @copalibre/copalibre'),
  );
  assert.ok(
    focusStep,
    `${workflowName} ${jobId} must run yarn workspaces focus @copalibre/copalibre`,
  );
  assert.match(String(focusStep.if ?? ''), /cache-hit != 'true'/);

  assert.ok(
    steps.some((step) => String(step.uses ?? '').startsWith('actions/download-artifact@')),
    `${workflowName} ${jobId} must download the cli-bundle artifact`,
  );

  const runs = steps.map((step) => step.run ?? '').join('\n');
  assert.doesNotMatch(runs, /yarn install --immutable/);
  assert.doesNotMatch(runs, /yarn workspace @copalibre\/copalibre run build(?![:\w-])/);
  assert.doesNotMatch(runs, /yarn workspace @copalibre\/copalibre run bundle(?![:\w-])/);

  if (expectNodeSeaCache) {
    const seaCacheStep = steps.find(
      (step) =>
        String(step.uses ?? '').startsWith('actions/cache@') &&
        String(step.with?.path ?? '').includes('copalibre-node-cache'),
    );
    assert.ok(seaCacheStep, `${workflowName} ${jobId} must cache COPALIBRE_NODE_CACHE_DIR`);
    assert.match(
      String(seaCacheStep.with?.key ?? ''),
      /^node-sea-\$\{\{ matrix\.target \}\}-\$\{\{ steps\.setup-node\.outputs\.node-version \}\}$/,
    );

    const buildBinaryStep = steps.find((step) =>
      String(step.run ?? '').includes('run build:binary'),
    );
    assert.ok(buildBinaryStep, `${workflowName} ${jobId} must run build:binary`);
    assert.equal(
      buildBinaryStep.env?.COPALIBRE_NODE_CACHE_DIR,
      seaCacheStep.with.path,
      `${workflowName} ${jobId} must pass COPALIBRE_NODE_CACHE_DIR to build:binary`,
    );
  }
}

test('copalibre-cli-build-check.yml pull_request.paths covers exact @copalibre/copalibre closure and excludes unrelated packages', () => {
  const workflow = loadWorkflow('copalibre-cli-build-check.yml');
  const paths = workflow.on?.pull_request?.paths ?? [];

  const closureDirs = discoverWorkspaceClosure('@copalibre/copalibre');
  assert.ok(closureDirs.includes('apps/copalibre'));
  assert.ok(closureDirs.length >= 10);

  for (const dir of closureDirs) {
    assert.ok(
      paths.includes(`${dir}/**`),
      `copalibre-cli-build-check.yml pull_request.paths is missing reachable dependency ${dir}/**`,
    );
  }
  assert.ok(paths.includes('yarn.lock'));
  assert.ok(paths.includes('.github/workflows/copalibre-cli-build-check.yml'));

  assert.equal(paths.includes('packages/**'), false, 'must not use broad packages/** trigger');
  for (const unrelated of [
    'packages/design-tokens/**',
    'packages/demo-datasets/**',
    'packages/contracts/**',
  ]) {
    assert.equal(
      paths.includes(unrelated),
      false,
      `copalibre-cli-build-check.yml pull_request.paths should exclude ${unrelated}`,
    );
  }
});

test('copalibre-cli-build-check.yml guards Corepack npm install to Windows only', () => {
  const workflow = loadWorkflow('copalibre-cli-build-check.yml');
  for (const [jobId, job] of Object.entries(workflow.jobs ?? {})) {
    for (const step of job.steps ?? []) {
      if (String(step.run ?? '').includes('npm install -g corepack')) {
        assert.equal(
          step.if,
          "runner.os == 'Windows'",
          `copalibre-cli-build-check.yml ${jobId}: corepack npm install must be guarded by runner.os == 'Windows'`,
        );
      }
    }
  }
});

test('copalibre-cli-build-check.yml and release-artifacts.yml share cli-bundle, cache node_modules & Node SEA archives, and pin SHAs', () => {
  const buildCheck = loadWorkflow('copalibre-cli-build-check.yml');
  assertPinnedActions('copalibre-cli-build-check.yml', buildCheck);
  assertCliBundleJob('copalibre-cli-build-check.yml', buildCheck);
  assertDownstreamCliJob(
    'copalibre-cli-build-check.yml',
    'build-and-smoke-test',
    buildCheck.jobs['build-and-smoke-test'],
    { expectNodeSeaCache: true },
  );

  const releaseArtifacts = loadWorkflow('release-artifacts.yml');
  assertPinnedActions('release-artifacts.yml', releaseArtifacts);
  assertCliBundleJob('release-artifacts.yml', releaseArtifacts);
  assertDownstreamCliJob('release-artifacts.yml', 'cli', releaseArtifacts.jobs.cli, {
    expectNodeSeaCache: true,
  });
  assertDownstreamCliJob('release-artifacts.yml', 'mcpb', releaseArtifacts.jobs.mcpb, {
    expectNodeSeaCache: false,
  });

  // Preserve release artifact names, retention, and manifest dependencies.
  const cliUpload = releaseArtifacts.jobs.cli.steps.find((step) =>
    String(step.uses ?? '').startsWith('actions/upload-artifact@'),
  );
  assert.equal(cliUpload?.with?.name, 'release-cli-${{ matrix.target }}');
  assert.equal(cliUpload?.with?.['retention-days'], 7);

  const mcpbUpload = releaseArtifacts.jobs.mcpb.steps.find((step) =>
    String(step.uses ?? '').startsWith('actions/upload-artifact@'),
  );
  assert.equal(mcpbUpload?.with?.name, 'release-mcpb');
  assert.equal(mcpbUpload?.with?.['retention-days'], 7);

  assert.deepEqual(releaseArtifacts.jobs.manifest.needs, ['images-assemble', 'cli', 'mcpb']);
});
