import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * Change-risk (CRAP) score: complexity^2 * (1 - coverage)^3 + complexity.
 * A function that is both complex and undertested scores high; either a low
 * complexity or a high coverage collapses the score back toward `complexity`.
 * The formula source and threshold rationale are in the CRAP-score reporting design.
 */
export const THRESHOLD = 30;

/**
 * Ratcheting debt register — same shape and rule as KNOWN_HARDCODED in
 * check-ui-text-catalogue-coverage.mjs. Key:
 * `<workspace>/<relative-file-path>#<enclosing named symbol>[.<nth-anonymous-child>]`.
 * Value: the CRAP score recorded when the function was grandfathered. A
 * recomputed score above THRESHOLD that isn't here, or a recorded score that
 * rises, fails the check. A recorded score may only fall (or be deleted once
 * it's fully addressed) — debt cannot grow back silently.
 */
export const KNOWN_CRAP = new Map([
  // Recorded by the first repository-wide run. A
  // score may only fall from here, or the entry be deleted once it does.
  // seriesStateBarLabels resolved (added tests; score 9.01).
  // titleFor resolved (lookup-table refactor; score 2.00).
  // ControlApp resolved (lookup-table refactor; score 12.00).
  // TournamentSetupWizard resolved (extracted NameStep,
  // DisciplineStep, FormatStep, WindowStep, RulesStep; score 10.00).
  // MatchConsoleTemplate resolved (extracted AlertsSection,
  // SyncStatusSection, BreadcrumbSection, StatusSection; score 20.06).
  // parseControlPath resolved (declarative ORG_SCOPED_ROUTES
  // / TOURNAMENT_SCOPED_ROUTES tables; score 10.08).
  // canActivate resolved (tests only, no refactor needed:
  // complexity 27 was already under threshold; score 27.04).
  // validateModulePackage resolved (extracted
  // validateDisciplineOrProfileSemantics; score 15.00).
  // computeAccounting resolved (extracted
  // foldSeriesGrainAccounting/foldMatchGrainAccounting/
  // foldStrengthOfScheduleStatistics/foldCumulativeStatistics; score 3.00).
  // validateCustomBracket resolved (extracted
  // validateBracketFields/assertTopologicalOrder; score 25.16).
  // generateNextSwissRoundFixtures resolved (extracted its
  // four comment-delineated phases: extractSwissHistory/calculateSwissScores/
  // allocateSwissBye/pairSwissRound; score 2.00).
  // foldStatistics resolved (extracted one handler per
  // collector source kind: foldParticipationCollector/
  // foldStatisticSourcedCollector/foldDerivedCollector/
  // foldEventSourcedCollector; score 10.00).
  // resolveSlot resolved (extracted resolveWinnerFromChildren;
  // score 21.25).
  // buildDoubleElimination resolved (extracted
  // buildDuelOrSeriesMatches, deduplicating the span>1/span<=1 match-building
  // shape repeated at all three call sites; score 15.10).
  // Exposed by expanding @copalibre/web coverage to src/components/**:
  ['@copalibre/web/src/components/tv/ui/organisms/TvRecentResults.tsx#TvRecentResults.1', 182.0],
  [
    '@copalibre/web/src/components/ui/organisms/standings-table-client.ts#initPlayerDialog.3',
    132.0,
  ],
  ['@copalibre/web/src/components/ui/organisms/MatchCard.tsx#MatchCard', 124.88],
  [
    '@copalibre/web/src/components/ui/organisms/standings-table-client.ts#initTableSorting.2',
    110.0,
  ],
  [
    '@copalibre/web/src/components/ui/organisms/standings-table-client.ts#initStandingsControls.0',
    90.0,
  ],
  ['@copalibre/web/src/components/ui/organisms/standings-table-client.ts#initTableSorting.1', 72.0],
  ['@copalibre/web/src/components/tv/TvDashboard.tsx#TvDashboard', 62.76],
  ['@copalibre/web/src/components/ui/organisms/standings-table-model.ts#deriveStandingsView', 49.0],
  ['@copalibre/web/src/components/ui/organisms/standings-table-client.ts#initTableSorting.0', 42.0],
  ['@copalibre/web/src/components/ui/organisms/standings-table-client.ts#applyClientSearch', 42.0],
  ['@copalibre/web/src/components/ui/organisms/standings-table-client.ts#handleSearchUpdate', 42.0],
  ['@copalibre/web/src/components/ui/organisms/standings-table-client.ts#swapStandings', 42.0],
  ['@copalibre/web/src/components/tv/TvPresentationLayout.tsx#TvPresentationLayout', 37.33],
  ['@copalibre/web/src/components/tv/ui/organisms/TvBracketView.tsx#tvBracketBranchLabel', 30.94],
]);

const BRANCH_KINDS = new Set([
  ts.SyntaxKind.IfStatement,
  ts.SyntaxKind.ConditionalExpression,
  ts.SyntaxKind.CaseClause,
  ts.SyntaxKind.CatchClause,
  ts.SyntaxKind.ForStatement,
  ts.SyntaxKind.ForInStatement,
  ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.WhileStatement,
  ts.SyntaxKind.DoStatement,
]);

const LOGICAL_OPERATORS = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
]);

const FUNCTION_KINDS = new Set([
  ts.SyntaxKind.FunctionDeclaration,
  ts.SyntaxKind.FunctionExpression,
  ts.SyntaxKind.ArrowFunction,
  ts.SyntaxKind.MethodDeclaration,
  ts.SyntaxKind.GetAccessor,
  ts.SyntaxKind.SetAccessor,
  ts.SyntaxKind.Constructor,
]);

function isBranchNode(node) {
  if (BRANCH_KINDS.has(node.kind)) return true;
  return ts.isBinaryExpression(node) && LOGICAL_OPERATORS.has(node.operatorToken.kind);
}

/**
 * McCabe cyclomatic complexity: 1 + branching nodes owned by this function.
 * Descending stops at a nested function-like node — its branches belong to
 * its own entry, not its parent's, matching how each is scored separately.
 */
export function complexityOf(fnNode) {
  let complexity = 1;
  function visit(node) {
    if (node !== fnNode && FUNCTION_KINDS.has(node.kind)) return;
    if (node !== fnNode && isBranchNode(node)) complexity++;
    ts.forEachChild(node, visit);
  }
  ts.forEachChild(fnNode, visit);
  return complexity;
}

/** The name a function-like node was declared with, or undefined if anonymous. */
function declaredName(node) {
  if (
    ts.isFunctionDeclaration(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessor(node) ||
    ts.isSetAccessor(node)
  ) {
    return node.name && ts.isIdentifier(node.name) ? node.name.text : undefined;
  }
  if (ts.isConstructorDeclaration(node)) return 'constructor';
  if ((ts.isFunctionExpression(node) || ts.isArrowFunction(node)) && node.name)
    return node.name.text;
  const parent = node.parent;
  if (parent && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name))
    return parent.name.text;
  if (parent && ts.isPropertyAssignment(parent) && ts.isIdentifier(parent.name))
    return parent.name.text;
  if (parent && ts.isPropertyDeclaration(parent) && ts.isIdentifier(parent.name))
    return parent.name.text;
  return undefined;
}

/**
 * Nearest ancestor with a stable name, for anonymous functions. Walking up
 * `.parent` (not the function-only chain) means a name attaches even when the
 * anonymous function's direct container is itself unnamed.
 */
function nearestNamedAncestor(node) {
  let current = node.parent;
  while (current) {
    const name =
      declaredName(current) ??
      ((ts.isClassDeclaration(current) || ts.isClassExpression(current)) && current.name
        ? current.name.text
        : undefined);
    if (name) return name;
    current = current.parent;
  }
  return '(module)';
}

function lineOf(sourceFile, pos) {
  return sourceFile.getLineAndCharacterOfPosition(pos).line + 1;
}

/**
 * Every function-like node in document order, with a stable identity. An
 * anonymous function's identity is `<nearest named ancestor>.<n>`, where `n`
 * counts prior anonymous siblings under the same ancestor — stable across a
 * pure reformat that shifts line numbers, since document order doesn't move.
 */
export function collectFunctions(sourceFile) {
  const functions = [];
  const anonymousIndexByAncestor = new Map();

  function visit(node) {
    if (FUNCTION_KINDS.has(node.kind)) {
      const name = declaredName(node);
      let identity = name;
      if (!identity) {
        const ancestor = nearestNamedAncestor(node);
        const index = anonymousIndexByAncestor.get(ancestor) ?? 0;
        anonymousIndexByAncestor.set(ancestor, index + 1);
        identity = `${ancestor}.${index}`;
      }
      functions.push({
        identity,
        startLine: lineOf(sourceFile, node.getStart(sourceFile)),
        endLine: lineOf(sourceFile, node.getEnd()),
        complexity: complexityOf(node),
      });
    }
    ts.forEachChild(node, visit);
  }
  ts.forEachChild(sourceFile, visit);
  return functions;
}

/**
 * Coverage ratio for the statements and branch locations whose reported line
 * falls within [startLine, endLine]. A function with no instrumented unit in
 * its span (a pure type signature, a trivial re-export) counts as covered —
 * there is nothing there to be undertested.
 */
export function coverageOf(entry, startLine, endLine) {
  let total = 0;
  let covered = 0;

  for (const [id, loc] of Object.entries(entry.statementMap)) {
    if (loc.start.line < startLine || loc.start.line > endLine) continue;
    total++;
    if (entry.s[id] > 0) covered++;
  }
  for (const [id, branch] of Object.entries(entry.branchMap)) {
    if (branch.loc.start.line < startLine || branch.loc.start.line > endLine) continue;
    const hits = entry.b[id] ?? [];
    for (let i = 0; i < branch.locations.length; i++) {
      total++;
      if (hits[i] > 0) covered++;
    }
  }

  return total === 0 ? 1 : covered / total;
}

export function crapScore(complexity, coverage) {
  return complexity ** 2 * (1 - coverage) ** 3 + complexity;
}

const NON_SOURCE = /\.(test|stories)\./;

/**
 * @param {string} workspaceName - e.g. "@copalibre/worker"
 * @param {string} workspaceDir - absolute path to the workspace directory
 * @returns {{ offenders: object[], scored: object[], warning?: string }}
 */
export function checkWorkspace(workspaceName, workspaceDir) {
  const coveragePath = join(workspaceDir, 'coverage', 'coverage-final.json');
  if (!existsSync(coveragePath)) {
    return {
      offenders: [],
      scored: [],
      warning: `${workspaceName}: no coverage-final.json yet, skipping`,
    };
  }

  const coverage = JSON.parse(readFileSync(coveragePath, 'utf8'));
  const offenders = [];
  const scored = [];

  for (const [absolutePath, entry] of Object.entries(coverage)) {
    if (NON_SOURCE.test(absolutePath) || !existsSync(absolutePath)) continue;
    const relativePath = relative(workspaceDir, absolutePath);
    const source = readFileSync(absolutePath, 'utf8');
    const sourceFile = ts.createSourceFile(
      absolutePath,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );

    for (const fn of collectFunctions(sourceFile)) {
      const coverageRatio = coverageOf(entry, fn.startLine, fn.endLine);
      // Rounded to 2dp: the register is hand-transcribed at that precision, and
      // a raw-float difference below it is not a real regression.
      const score = Math.round(crapScore(fn.complexity, coverageRatio) * 100) / 100;
      const key = `${workspaceName}/${relativePath}#${fn.identity}`;
      const recorded = KNOWN_CRAP.get(key);
      scored.push({ key, score, complexity: fn.complexity, coverage: coverageRatio });

      if (recorded === undefined) {
        if (score > THRESHOLD) {
          offenders.push({
            key,
            score,
            complexity: fn.complexity,
            coverage: coverageRatio,
            reason: `new function above threshold ${THRESHOLD}`,
          });
        }
      } else if (score > recorded) {
        offenders.push({
          key,
          score,
          complexity: fn.complexity,
          coverage: coverageRatio,
          reason: `regressed from recorded ${recorded.toFixed(2)}`,
        });
      }
    }
  }

  return { offenders, scored };
}

export function findWorkspaces(repoRoot) {
  const manifest = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
  const workspaces = [];
  for (const pattern of manifest.workspaces) {
    const baseDir = join(repoRoot, pattern.replace(/\/\*$/, ''));
    if (!existsSync(baseDir)) continue;
    for (const entry of readdirSync(baseDir)) {
      const workspaceDir = join(baseDir, entry);
      const packageJsonPath = join(workspaceDir, 'package.json');
      if (!existsSync(packageJsonPath)) continue;
      const { name } = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
      workspaces.push({ name, dir: workspaceDir });
    }
  }
  return workspaces;
}

export function runCheck(repoRoot) {
  const offenders = [];
  const scored = [];
  const warnings = [];
  for (const { name, dir } of findWorkspaces(repoRoot)) {
    const result = checkWorkspace(name, dir);
    offenders.push(...result.offenders);
    scored.push(...result.scored);
    if (result.warning) warnings.push(result.warning);
  }
  return { offenders, scored, warnings };
}

/** Writes every scored function, sorted by score descending, as JSON to `reportPath`. */
export function writeReport(scored, reportPath) {
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  writeFileSync(reportPath, JSON.stringify(sorted, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const repoRoot = fileURLToPath(new URL('../', import.meta.url));
  const { offenders, scored, warnings } = runCheck(repoRoot);

  const reportFlag = process.argv.find((arg) => arg.startsWith('--report='));
  if (reportFlag) {
    writeReport(scored, reportFlag.slice('--report='.length));
  }

  for (const warning of warnings) {
    process.stdout.write(`[33m[WARN][0m ${warning}\n`);
  }

  if (offenders.length === 0) {
    process.stdout.write('[32m[PASS][0m No change-risk (CRAP) offenders found.\n');
    process.exit(0);
  }

  process.stdout.write(`[31m[FAIL][0m ${offenders.length} change-risk (CRAP) offender(s):\n\n`);
  for (const offender of offenders.sort((a, b) => b.score - a.score)) {
    process.stdout.write(
      `  ${offender.key}\n` +
        `    CRAP ${offender.score.toFixed(2)} (complexity ${offender.complexity}, coverage ` +
        `${(offender.coverage * 100).toFixed(0)}%) — ${offender.reason}\n`,
    );
  }
  process.exit(1);
}
