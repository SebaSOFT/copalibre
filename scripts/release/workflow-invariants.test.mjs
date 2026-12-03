/**
 * Structure checks of the release and CI workflows. They parse the
 * workflows with `yaml` and read scripts/release/publish.sh, so they need no network.
 *
 * WORKFLOW_INVARIANTS_ROOT names another checkout (a directory with .github/workflows and
 * scripts/release/publish.sh). It exists for the deliberate-break checks, which run
 * this suite on a temporary copy with one change. Unset, the suite reads this repository.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { parse } from 'yaml';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ROOT = process.env.WORKFLOW_INVARIANTS_ROOT ?? DEFAULT_ROOT;

/** The workflows whose non-`uses` jobs must declare a time limit. */
export const TIMED_WORKFLOWS = Object.freeze([
  'ci.yml',
  'release.yml',
  'copalibre-cli-release.yml',
  'copalibre-cli-build-check.yml',
  'release-artifacts.yml',
  'release-health.yml',
]);

/** The step names publish.sh runs, in the order the release requires. */
export const PUBLISH_STEPS = Object.freeze(['draft', 'assets', 'images', 'release', 'latest']);

/**
 * Publication commands. A line of a workflow `run` script that matches one of these
 * publishes something. `publish.sh` is a publication unless the line says --dry-run.
 */
export const PUBLICATION_COMMANDS = Object.freeze([
  {
    label: 'gh release create|upload|edit|delete',
    re: /\bgh\s+release\s+(create|upload|edit|delete)\b/,
  },
  { label: 'skopeo copy', re: /\bskopeo\s+copy\b/ },
  { label: 'docker push', re: /\bdocker\s+push\b/ },
  { label: 'buildx --push', re: /\bbuildx\b.*--push\b/ },
  { label: 'git push', re: /\bgit\s+push\b/ },
  { label: 'candidate-images.sh publish', re: /candidate-images\.sh\s+publish\b/ },
  { label: 'repair.sh upload', re: /repair\.sh\s+upload\b/ },
  { label: 'publish.sh', re: /(^|[\s/])publish\.sh\b/, unlessDryRun: true },
]);

/**
 * The only jobs that may publish. Every occurrence found by the repository grep is in
 * one of them. Other occurrences would need an entry here, with its reason.
 */
export const PUBLISHING_JOBS = Object.freeze([
  {
    file: 'release.yml',
    job: 'publish',
    reason: 'publish.sh without --dry-run, after verify',
  },
  {
    file: 'copalibre-cli-release.yml',
    job: 'publish-missing',
    reason: 'repair.sh upload of the missing assets',
  },
]);

/** Occurrences outside PUBLISHING_JOBS that are allowed, each with its reason. The grep finds none. */
export const PUBLICATION_ALLOWLIST = Object.freeze([]);

/**
 * @param {string} root
 * @returns {Map<string, object>} every workflow file of <root>/.github/workflows, parsed
 */
export function loadWorkflows(root) {
  const dir = join(root, '.github', 'workflows');
  const workflows = new Map();
  for (const name of readdirSync(dir).filter((file) => file.endsWith('.yml'))) {
    workflows.set(name, parse(readFileSync(join(dir, name), 'utf8')));
  }
  return workflows;
}

/** @returns {{ file: string, job: string, steps: object[] }[]} every job, with its steps */
function jobsOf(workflows) {
  const jobs = [];
  for (const [file, workflow] of workflows) {
    for (const [job, body] of Object.entries(workflow.jobs ?? {})) {
      jobs.push({ file, job, body, steps: body.steps ?? [] });
    }
  }
  return jobs;
}

/** @returns {string[]} the job ids that need a numeric time limit (every job without `uses`) */
export function timeoutProblems(workflows) {
  const problems = [];
  for (const file of TIMED_WORKFLOWS) {
    const workflow = workflows.get(file);
    if (!workflow) {
      problems.push(`${file}: missing`);
      continue;
    }
    for (const [job, body] of Object.entries(workflow.jobs ?? {})) {
      if (body.uses) continue;
      if (typeof body['timeout-minutes'] !== 'number') {
        problems.push(`${file} ${job}: no numeric timeout-minutes`);
      }
    }
  }
  return problems;
}

/**
 * A `run` script's lines without the comment lines, so a comment that names a command is not a
 * command.
 *
 * @param {object} step
 * @returns {string[]}
 */
function runLines(step) {
  if (typeof step.run !== 'string') return [];
  return step.run.split('\n').filter((line) => !/^\s*#/.test(line));
}

/**
 * The publication commands a workflow's jobs run, outside the allowed jobs.
 *
 * @param {Map<string, object>} workflows
 * @returns {string[]} one problem per offending line
 */
export function publicationProblems(workflows) {
  const problems = [];
  for (const { file, job, steps } of jobsOf(workflows)) {
    const allowed = PUBLISHING_JOBS.some((entry) => entry.file === file && entry.job === job);
    const allowedHere = PUBLICATION_ALLOWLIST.some(
      (entry) => entry.file === file && entry.job === job,
    );
    if (allowed || allowedHere) continue;
    for (const step of steps) {
      for (const line of runLines(step)) {
        for (const { label, re, unlessDryRun } of PUBLICATION_COMMANDS) {
          if (!re.test(line)) continue;
          if (unlessDryRun && line.includes('--dry-run')) continue;
          problems.push(`${file} ${job}: ${label} (${line.trim()})`);
        }
      }
    }
  }
  return problems;
}

/**
 * A build step that runs the MCPB or binary build comes after the steps that compile and bundle the
 * CLI — either earlier in the same job, or in an upstream `needs` job whose compiled bundle
 * artifact is downloaded before packaging.
 *
 * @param {Map<string, object>} workflows
 * @returns {string[]}
 */
export function buildOrderProblems(workflows) {
  const problems = [];
  const BUILD = /\brun build(?![:\w-])/;
  const BUNDLE = /\brun bundle(?![:\w-])/;
  const PACKAGE = /\brun build:(mcpb|binary)\b/;
  const isUpload = (step) => String(step.uses ?? '').startsWith('actions/upload-artifact@');
  const isDownload = (step) => String(step.uses ?? '').startsWith('actions/download-artifact@');
  const jobProducesBundle = (jobBody) => {
    const steps = jobBody?.steps ?? [];
    const uploadIndex = steps.findIndex(isUpload);
    if (uploadIndex < 0) return false;
    const beforeUpload = steps.slice(0, uploadIndex).flatMap(runLines);
    const buildIndex = beforeUpload.findIndex((line) => BUILD.test(line));
    const bundleIndex = beforeUpload.findIndex((line) => BUNDLE.test(line));
    return buildIndex >= 0 && bundleIndex > buildIndex;
  };
  for (const [file, workflow] of workflows) {
    const workflowJobs = workflow.jobs ?? {};
    for (const [job, body] of Object.entries(workflowJobs)) {
      const steps = body.steps ?? [];
      const needs = [body.needs ?? []].flat();
      const hasUpstreamBundle = needs.some((need) => jobProducesBundle(workflowJobs[need]));
      steps.forEach((step, index) => {
        const lines = runLines(step);
        if (!lines.some((line) => PACKAGE.test(line))) return;
        const beforeSteps = steps.slice(0, index);
        const beforeLines = beforeSteps.flatMap(runLines);
        const builtInJob =
          beforeLines.some((line) => BUILD.test(line)) &&
          beforeLines.some((line) => BUNDLE.test(line));
        const downloadedFromBundleJob = hasUpstreamBundle && beforeSteps.some(isDownload);
        if (!builtInJob && !downloadedFromBundleJob) {
          problems.push(
            `${file} ${job}: ${lines.find((line) => PACKAGE.test(line)).trim()} has no earlier build and bundle in its job or upstream bundle job`,
          );
        }
      });
    }
  }
  return problems;
}

/** @returns {string[]} workflows whose triggers include workflow_run */
export function workflowRunProblems(workflows) {
  const problems = [];
  for (const [file, workflow] of workflows) {
    const on = workflow.on ?? workflow[true];
    const triggers = typeof on === 'string' ? [on] : Array.isArray(on) ? on : Object.keys(on ?? {});
    if (triggers.includes('workflow_run')) problems.push(`${file}: triggers on workflow_run`);
  }
  return problems;
}

/**
 * Commands that call the GitHub API through `gh`: they fail in Actions without a token, and
 * stubbed tests cannot notice. A dry run of publish.sh makes no gh call.
 */
const GH_CALLERS = [
  /(^|[\s/;|&(])gh\s/,
  /repair\.sh\b/,
  /verify-release-complete\.mjs\b/,
  /check-dependabot-alerts\.mjs\b/,
];

/**
 * Every step that calls gh, directly or through the release scripts, has GH_TOKEN in its own,
 * its job's or its workflow's env.
 *
 * @param {Map<string, object>} workflows
 * @returns {string[]} one problem per step without a token
 */
export function ghTokenProblems(workflows) {
  const problems = [];
  for (const [file, workflow] of workflows) {
    for (const [job, body] of Object.entries(workflow.jobs ?? {})) {
      for (const step of body.steps ?? []) {
        const calls = runLines(step).some(
          (line) =>
            !/publish\.sh\b[^\n]*--dry-run/.test(line) &&
            (GH_CALLERS.some((pattern) => pattern.test(line)) || /publish\.sh\b/.test(line)),
        );
        const token = step.env?.GH_TOKEN ?? body.env?.GH_TOKEN ?? workflow.env?.GH_TOKEN;
        if (calls && !token) {
          problems.push(
            `${file} ${job}: "${step.name ?? runLines(step)[0]}" calls gh without GH_TOKEN`,
          );
        }
      }
    }
  }
  return problems;
}

/**
 * release.yml orders its jobs prepare, artifacts, verify, publish, complete, and publish.sh runs its
 * five steps in the release order.
 *
 * @param {Map<string, object>} workflows
 * @param {string} publishSh the text of scripts/release/publish.sh
 * @returns {string[]}
 */
export function publicationOrderProblems(workflows, publishSh) {
  const problems = [];
  const jobs = workflows.get('release.yml')?.jobs ?? {};
  const needs = (job) => [jobs[job]?.needs ?? []].flat();
  const requires = [
    ['verify', 'artifacts'],
    ['publish', 'verify'],
    ['complete', 'publish'],
  ];
  for (const [job, need] of requires) {
    if (!needs(job).includes(need)) problems.push(`release.yml: job ${job} does not need ${need}`);
  }
  const order = [...publishSh.matchAll(/^step (\w+)$/gm)].map((match) => match[1]);
  if (order.join(' ') !== PUBLISH_STEPS.join(' ')) {
    problems.push(
      `publish.sh runs steps [${order.join(', ')}], expected [${PUBLISH_STEPS.join(', ')}]`,
    );
  }
  return problems;
}

/** @returns {string[]} problems with the release-rehearsal job of ci.yml */
export function rehearsalProblems(workflows) {
  const ci = workflows.get('ci.yml')?.jobs ?? {};
  const job = ci['release-rehearsal'];
  if (!job) return ['ci.yml: no release-rehearsal job'];
  const problems = [];
  if (job.uses !== './.github/workflows/release-artifacts.yml') {
    problems.push('ci.yml release-rehearsal does not call release-artifacts.yml');
  }
  const gate = String(job.if ?? '');
  if (
    !gate.includes("needs.detect-changes.outputs.release_candidate == 'true'") ||
    !gate.includes("github.event_name != 'push'")
  ) {
    problems.push('ci.yml release-rehearsal is not gated on release_candidate and not push');
  }
  return problems;
}

/**
 * A run step that pipes the output of repair.sh must set pipefail, or a failing repair.sh is
 * hidden by the pipe's exit status.
 *
 * @param {Map<string, object>} workflows
 * @returns {string[]} one problem per step that pipes repair.sh without pipefail
 */
export function repairPipeProblems(workflows) {
  const problems = [];
  for (const { file, job, steps } of jobsOf(workflows)) {
    for (const step of steps) {
      const lines = runLines(step);
      const piped = lines.some((line) => /repair\.sh\s+\S.*\|/.test(line));
      if (!piped) continue;
      if (!lines.some((line) => /^\s*set\s.*\bpipefail\b/.test(line))) {
        problems.push(`${file} ${job}: repair.sh output is piped without pipefail`);
      }
    }
  }
  return problems;
}

// ---- Tests -------------------------------------------------------------------------------------

const workflows = loadWorkflows(ROOT);
const publishSh = readFileSync(join(ROOT, 'scripts', 'release', 'publish.sh'), 'utf8');

test('the workflow directory holds the six timed workflows and release-artifacts.yml', () => {
  for (const file of TIMED_WORKFLOWS) assert.ok(workflows.has(file), `${file} is missing`);
  assert.ok(workflows.size >= TIMED_WORKFLOWS.length);
});

test('every job without `uses` in the six workflows declares a numeric time limit', () => {
  assert.deepEqual(timeoutProblems(workflows), []);
});

test('a build that runs build:mcpb or build:binary follows the build and the bundle in its job', () => {
  assert.deepEqual(buildOrderProblems(workflows), []);
});

test('publication commands appear only in the publishing jobs', () => {
  assert.deepEqual(publicationProblems(workflows), []);
});

test('no workflow publishes from a workflow_run trigger', () => {
  assert.deepEqual(workflowRunProblems(workflows), []);
});

test('release.yml publishes draft, assets, images, release, latest, and publish.sh runs its steps in that order', () => {
  assert.deepEqual(publicationOrderProblems(workflows, publishSh), []);
});

test('ci.yml runs the release rehearsal on release candidates only', () => {
  assert.deepEqual(rehearsalProblems(workflows), []);
});

test('every step that calls gh has GH_TOKEN', () => {
  assert.deepEqual(ghTokenProblems(workflows), []);
});

// ---- Fixture checks of the matchers, no workflow needed -----------------------------------------

test('a publish.sh line with --dry-run is not a publication', () => {
  const line = '      - run: scripts/release/publish.sh --dry-run "1.0.0" release';
  const hits = PUBLICATION_COMMANDS.filter(
    ({ re, unlessDryRun }) => re.test(line) && !(unlessDryRun && line.includes('--dry-run')),
  );
  assert.deepEqual(hits, []);
});

test('a gh release download is not a publication, a gh release upload is', () => {
  const download = PUBLICATION_COMMANDS.find((c) => c.label.startsWith('gh release'));
  assert.equal(download.re.test('gh release download v1 --pattern x'), false);
  assert.equal(download.re.test('gh release upload v1 file --clobber'), true);
});

test('a comment that names a publication is not a command', () => {
  const fixture = new Map([
    ['ci.yml', { jobs: { lint: { steps: [{ run: '# gh release upload v1 later\necho ok' }] } } }],
  ]);
  assert.deepEqual(publicationProblems(fixture), []);
});

test('a bundle step placed after build:mcpb is reported', () => {
  const fixture = new Map([
    [
      'release-artifacts.yml',
      {
        jobs: {
          mcpb: {
            steps: [
              { run: 'yarn workspace @copalibre/copalibre run build' },
              { run: 'yarn workspace @copalibre/copalibre run build:mcpb' },
              { run: 'yarn workspace @copalibre/copalibre run bundle' },
            ],
          },
        },
      },
    ],
  ]);
  assert.equal(buildOrderProblems(fixture).length, 1);
});

test('packaging without downloading an upstream cli-bundle artifact is reported', () => {
  const missingDownload = new Map([
    [
      'release-artifacts.yml',
      {
        jobs: {
          'cli-bundle': {
            steps: [
              { run: 'yarn workspace @copalibre/copalibre run build' },
              { run: 'yarn workspace @copalibre/copalibre run bundle' },
              { uses: 'actions/upload-artifact@v7' },
            ],
          },
          cli: {
            needs: 'cli-bundle',
            steps: [
              { run: 'yarn workspace @copalibre/copalibre run build:binary --target linux-x86_64' },
            ],
          },
        },
      },
    ],
  ]);
  assert.equal(buildOrderProblems(missingDownload).length, 1);
});

test('a step that pipes repair.sh output sets pipefail', () => {
  assert.deepEqual(repairPipeProblems(workflows), []);
});

test('a repair.sh pipe without pipefail is reported, with pipefail it is not', () => {
  const unguarded = new Map([
    [
      'copalibre-cli-release.yml',
      {
        jobs: {
          prepare: { steps: [{ run: 'missing=$(repair.sh missing 2.0.0 | paste -sd" " -)' }] },
        },
      },
    ],
  ]);
  assert.equal(repairPipeProblems(unguarded).length, 1);
  const guarded = new Map([
    [
      'copalibre-cli-release.yml',
      {
        jobs: {
          prepare: {
            steps: [
              { run: 'set -euo pipefail\nmissing=$(repair.sh missing 2.0.0 | paste -sd" " -)' },
            ],
          },
        },
      },
    ],
  ]);
  assert.deepEqual(repairPipeProblems(guarded), []);
});

/**
 * Runs the failure step of release-health.yml with a gh stand-in that logs its calls.
 *
 * @param {{ report: string, errors: string }} files the contents of the report and error files
 * @returns {{ status: number, stderr: string, calls: string[], body: string | null }}
 */
function runHealthFailureStep({ report, errors }) {
  const step = workflows
    .get('release-health.yml')
    .jobs.check.steps.find((entry) => entry.name === 'Open or update the issue on failure');
  const dir = mkdtempSync(join(tmpdir(), 'health-step-'));
  try {
    const bin = join(dir, 'bin');
    mkdirSync(bin);
    const log = join(dir, 'gh.log');
    writeFileSync(join(bin, 'gh'), `#!/bin/sh\necho "$*" >> "${log}"\nexit 0\n`);
    chmodSync(join(bin, 'gh'), 0o755);
    const reportFile = join(dir, 'report.md');
    const errorsFile = join(dir, 'verify-errors.txt');
    writeFileSync(reportFile, report);
    writeFileSync(errorsFile, errors);
    const result = spawnSync('bash', ['-c', step.run], {
      env: {
        PATH: `${bin}:${process.env.PATH}`,
        RUNNER_TEMP: dir,
        VERSION: '2.0.0',
        REPORT: reportFile,
        ERRORS: errorsFile,
        BODY: join(dir, 'issue-body.md'),
      },
      encoding: 'utf8',
    });
    const calls = existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean) : [];
    const body = existsSync(join(dir, 'issue-body.md'))
      ? readFileSync(join(dir, 'issue-body.md'), 'utf8')
      : null;
    return { status: result.status, stderr: result.stderr, calls, body };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('the release-health failure step posts the error output when the report is empty', () => {
  const result = runHealthFailureStep({ report: '', errors: 'verify-release-complete: boom\n' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.body, /stopped before it reported[\s\S]*verify-release-complete: boom/);
  assert.match(result.calls.at(-1), /^issue create --title Release v2\.0\.0 is incomplete/);
});

test('the release-health failure step refuses an empty issue body', () => {
  const result = runHealthFailureStep({ report: '', errors: '' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /no issue is posted/);
  assert.deepEqual(result.calls, []);
});

test('a repair.sh step without GH_TOKEN is reported, with it in the step or job env it is not', () => {
  const step = {
    name: 'Assemble the release directory',
    run: '.release-tooling/scripts/release/repair.sh assemble "2.0.0" build release',
  };
  const workflow = (steps, env) =>
    new Map([['copalibre-cli-release.yml', { jobs: { 'publish-missing': { env, steps } } }]]);
  assert.deepEqual(ghTokenProblems(workflow([step])), [
    'copalibre-cli-release.yml publish-missing: "Assemble the release directory" calls gh without GH_TOKEN',
  ]);
  assert.deepEqual(ghTokenProblems(workflow([{ ...step, env: { GH_TOKEN: 'x' } }])), []);
  assert.deepEqual(ghTokenProblems(workflow([step], { GH_TOKEN: 'x' })), []);
  assert.deepEqual(
    ghTokenProblems(workflow([{ run: 'scripts/release/publish.sh --dry-run "$v" release' }])),
    [],
  );
});
