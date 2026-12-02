import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Enforces platform/design-token-integrity's rule that a design-detector exception is a recorded
// decision, not a silence. `.impeccable/config.json` lists what the detector is told to ignore; an
// entry with no reason, or one that turns a rule off everywhere under a wildcard, is how a finding
// stops being reviewable. Mirrors check-doc-routes.mjs's shape: pure, testable functions plus a
// thin main().

/** Long enough to name who decided and on what evidence, short enough not to demand an essay. */
export const MINIMUM_REASON_LENGTH = 60;

function isValidTimestamp(value) {
  return typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Date.parse(value));
}

function rationaleProblems(label, record) {
  const problems = [];
  if (!record || typeof record !== 'object') {
    problems.push(`${label} has no rationale record (expected reason and createdAt)`);
    return problems;
  }
  if (typeof record.reason !== 'string' || record.reason.trim().length < MINIMUM_REASON_LENGTH) {
    problems.push(
      `${label} has no reason of at least ${MINIMUM_REASON_LENGTH} characters: say who decided and on what evidence`,
    );
  }
  if (!isValidTimestamp(record.createdAt)) {
    problems.push(`${label} records no valid createdAt timestamp`);
  }
  return problems;
}

/** Each way an `ignoreValues` entry fails to be a recorded decision, naming it for the reader. */
export function problemsWith(entry, index) {
  const label = `ignoreValues[${index}] (${entry.rule ?? 'no rule'}${
    entry.value === undefined ? '' : ` ${entry.value}`
  })`;
  const problems = [];
  if (typeof entry.rule !== 'string' || entry.rule.trim() === '') {
    problems.push(`${label} names no rule`);
  }
  if (typeof entry.reason !== 'string' || entry.reason.trim().length < MINIMUM_REASON_LENGTH) {
    problems.push(
      `${label} has no reason of at least ${MINIMUM_REASON_LENGTH} characters: say who decided and on what evidence`,
    );
  }
  if (!isValidTimestamp(entry.createdAt)) {
    problems.push(`${label} records no createdAt`);
  }
  const files = Array.isArray(entry.files) ? entry.files : [];
  if (entry.value === '*' && files.length === 0) {
    problems.push(`${label} turns the rule off everywhere: scope it to the files it is about`);
  }
  return problems;
}

/** Every problem in a parsed `.impeccable/config.json`, in entry order. */
export function configProblems(config) {
  const detector = config?.detector;
  if (!detector || typeof detector !== 'object') return [];

  const problems = [];
  const entries = detector.ignoreValues;
  if (entries !== undefined) {
    if (!Array.isArray(entries)) {
      problems.push('detector.ignoreValues is not a list');
    } else {
      problems.push(...entries.flatMap((entry, index) => problemsWith(entry, index)));
    }
  }

  const ignoreFiles = detector.ignoreFiles;
  if (ignoreFiles !== undefined) {
    if (!Array.isArray(ignoreFiles)) {
      problems.push('detector.ignoreFiles is not a list');
    } else {
      const reasons = detector.ignoreFileReasons ?? {};
      for (let index = 0; index < ignoreFiles.length; index += 1) {
        const file = ignoreFiles[index];
        const label = `ignoreFiles[${index}] (${typeof file === 'string' ? file : 'invalid'})`;
        if (typeof file !== 'string' || file.trim() === '') {
          problems.push(`${label} must be a non-empty file path string`);
          continue;
        }
        problems.push(...rationaleProblems(label, reasons[file]));
      }
    }
  }

  const ignoreRules = detector.ignoreRules;
  if (ignoreRules !== undefined) {
    if (!Array.isArray(ignoreRules)) {
      problems.push('detector.ignoreRules is not a list');
    } else {
      const reasons = detector.ignoreRuleReasons ?? {};
      for (let index = 0; index < ignoreRules.length; index += 1) {
        const rule = ignoreRules[index];
        const label = `ignoreRules[${index}] (${typeof rule === 'string' ? rule : 'invalid'})`;
        if (typeof rule !== 'string' || rule.trim() === '') {
          problems.push(`${label} must be a non-empty rule id string`);
          continue;
        }
        problems.push(...rationaleProblems(label, reasons[rule]));
      }
    }
  }

  return problems;
}

function main() {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
  const config = JSON.parse(readFileSync(join(repoRoot, '.impeccable/config.json'), 'utf8'));
  const problems = configProblems(config);
  if (problems.length > 0) {
    process.stderr.write(
      `${problems.length} detector exception(s) are not recorded decisions:\n` +
        problems.map((problem) => `  - ${problem}\n`).join(''),
    );
    process.exitCode = 1;
    return;
  }
  const valueCount = config.detector?.ignoreValues?.length ?? 0;
  const fileCount = config.detector?.ignoreFiles?.length ?? 0;
  const ruleCount = config.detector?.ignoreRules?.length ?? 0;
  process.stdout.write(
    `Detector exceptions OK: ${valueCount} ignoreValues, ${fileCount} ignoreFiles, ${ruleCount} ignoreRules, each with a reason.\n`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
