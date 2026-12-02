import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { configProblems, problemsWith } from './check-detector-exceptions.mjs';

const REASON =
  'Agent: DESIGN.md prescribes this rail and the row carries its written label, so it is a cue.';
const entry = (overrides = {}) => ({
  rule: 'side-tab',
  value: '*',
  files: ['apps/web/src/components/Row.astro'],
  createdAt: '2026-11-16T20:00:00.000Z',
  reason: REASON,
  ...overrides,
});

test('an entry with a reason, a date and a file scope is a recorded decision', () => {
  assert.deepEqual(problemsWith(entry(), 0), []);
});

test('an entry with no reason, or a one-word one, is not', () => {
  assert.match(problemsWith(entry({ reason: undefined }), 0)[0], /no reason of at least 60/);
  assert.match(problemsWith(entry({ reason: 'fine' }), 0)[0], /no reason of at least 60/);
});

test('a wildcard with no files turns the rule off everywhere', () => {
  assert.match(problemsWith(entry({ files: [] }), 0)[0], /off everywhere/);
  assert.deepEqual(problemsWith(entry({ value: 'Inter', files: [] }), 0), []);
});

test('an entry with no date, malformed date, or no rule is named', () => {
  assert.match(problemsWith(entry({ createdAt: '' }), 0)[0], /no createdAt/);
  assert.match(problemsWith(entry({ createdAt: '2026-09-12T05-41-08Z' }), 0)[0], /no createdAt/);
  assert.match(problemsWith(entry({ rule: '' }), 0)[0], /names no rule/);
});

test('ignoreFiles requires a rationale record with reason and valid createdAt', () => {
  const missing = configProblems({
    detector: { ignoreFiles: ['apps/web/src/Foo.tsx'] },
  });
  assert.equal(missing.length, 1);
  assert.match(missing[0], /ignoreFiles\[0\].*no rationale record/);

  const shortReason = configProblems({
    detector: {
      ignoreFiles: ['apps/web/src/Foo.tsx'],
      ignoreFileReasons: {
        'apps/web/src/Foo.tsx': { reason: 'too short', createdAt: 'not-a-date' },
      },
    },
  });
  assert.equal(shortReason.length, 2);

  const valid = configProblems({
    detector: {
      ignoreFiles: ['apps/web/src/Foo.tsx'],
      ignoreFileReasons: {
        'apps/web/src/Foo.tsx': { reason: REASON, createdAt: '2026-11-16T20:00:00.000Z' },
      },
    },
  });
  assert.deepEqual(valid, []);
});

test('ignoreRules requires a rationale record with reason and valid createdAt', () => {
  const missing = configProblems({
    detector: { ignoreRules: ['side-tab'] },
  });
  assert.equal(missing.length, 1);
  assert.match(missing[0], /ignoreRules\[0\].*no rationale record/);

  const valid = configProblems({
    detector: {
      ignoreRules: ['side-tab'],
      ignoreRuleReasons: {
        'side-tab': { reason: REASON, createdAt: '2026-11-16T20:00:00.000Z' },
      },
    },
  });
  assert.deepEqual(valid, []);
});

test('every problem of every entry is reported, with its position', () => {
  const problems = configProblems({
    detector: { ignoreValues: [entry(), entry({ reason: '' }), entry({ files: [] })] },
  });
  assert.equal(problems.length, 2);
  assert.match(problems[0], /ignoreValues\[1\]/);
  assert.match(problems[1], /ignoreValues\[2\]/);
});

test('a config with no exceptions has no problems', () => {
  assert.deepEqual(configProblems({}), []);
  assert.deepEqual(configProblems({ detector: { ignoreValues: [] } }), []);
});

test('the repository config passes', () => {
  const config = JSON.parse(
    readFileSync(new URL('../.impeccable/config.json', import.meta.url), 'utf8'),
  );
  assert.deepEqual(configProblems(config), []);
});
