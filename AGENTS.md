# Repository Guidelines

## Scope and Structure

CopaLibre is a Yarn 4 TypeScript monorepo for tournament operations. It targets Node 26, as `.nvmrc`, the `Dockerfile` and CI all pin; run `nvm use` in a fresh shell. Run commands from this directory. Applications live in `apps/` (`api`, `web`, `events`, workers); reusable domain and infrastructure code lives in `packages/`; operational decisions and implementation plans live in `openspec/`.

Read the active OpenSpec change before editing. Use `openspec validate <change> --strict` after updating its artifacts. Completed changes are synced and archived only after implementation and verification are complete.

Yarn must use the conventional `node-modules` linker with the global cache. Do not enable PnP or Zero-Installs, and do not commit Yarn cache artifacts. Workspace scripts executing a root development tool follow the explicit `../../node_modules/.bin/<tool>` pattern when Yarn does not expose the hoisted binary.

## Mandatory Working Rules

Every software development task in this repository follows these rules, whatever the agent or harness (owner decision, 2026-11-26).

### Mandatory tooling

- **OpenSpec.** Every feature or fix is delivered as an OpenSpec change, validated with `openspec validate <change> --strict`, archived after merge and promoted per [`docs/agents/ci-and-release.md`](docs/agents/ci-and-release.md#feature-delivery-pipeline).
- **rtk.** Command output goes through `rtk` so it does not flood context, including the Yarn gate scripts the shell hook does not rewrite.
- **CodeGraph.** Map blast radius, callers, callees and related tests with `codegraph_*` tools before editing a symbol, and run `codegraph_pr_context` against `develop` before opening a PR. Grep only for literals the graph cannot see (CSS classes, catalogue keys, copy).
- **Communication rules.** The 20 rules below apply to every response, commit message, PR description and document an agent writes.
- **Pre-push CI parity checklist.** Always run these cheap local checks (and include them in every subagent brief) before pushing, because `yarn lint` alone does not run all of them:
  - CSS edits: `yarn workspace @copalibre/design-tokens check:integrity` (`@media` widths must match declared `--cl-breakpoint-*` tokens: `375px`, `768px`, `1024px`, `1440px`).
  - i18n catalogue edits: `node scripts/check-copy-voice.mjs` (never put all-uppercase strings in catalogues; keep normal casing and let CSS `text-transform` uppercase visually) and run `gh pr edit` with `node scripts/list-changed-strings.mjs --base origin/develop` **before** `git push` (so CI's `synchronize` event sees the updated PR body).
  - Promoted specs / docs: `node scripts/check-change-number-references.mjs` (when `openspec archive` creates a new `openspec/specs/<capability>/spec.md`, replace its auto-generated `## Purpose` placeholder before committing).
  - Web components / imports: `node --test scripts/lib/component-graph.test.mjs` (update counts in the same commit when nodes or edges change).

### Preferred delivery

- **feature-delivery skill.** Use it to ship changes end to end; see [`docs/agents/ci-and-release.md`](docs/agents/ci-and-release.md#feature-delivery-pipeline).
- **Haiku developer agent.** Implementation goes to a Haiku developer subagent briefed with senior developer context: this file, the change's proposal, design, tasks and delta specs, the CodeGraph steps above, the full local gate suite run in the foreground (full `yarn lint`, e2e under both `e2e/` and `apps/web/tests/`), a self-review of its own diff, and no push, PR or merge. The main session, on a stronger model, then runs a code review, `codegraph_pr_context` and a design review of the diff before it opens the PR.
- **Subagent context budget.** Keep delegated implementation runs lean so input tokens do not compound quadratically across deep turn chains:
  - **Do not read `DESIGN.md` in full** inside a subagent (it adds ~46k characters in turn 1); pass only the relevant tokens/rules in the brief or read targeted line ranges when needed.
  - **Split broad scopes across parallel subagents** when a change spans >25 files or multiple independent surfaces (e.g., model/components in one subagent, stories/i18n/E2E in another) so each worker stays under ~70–80 turns.
  - **Batch reads and searches:** read targeted line ranges once rather than re-reading the same large file across turns, prefer `codegraph_*` for symbol structure, and combine related literal searches into a single shell command.

### Communication rules

1. Embody the role of the most qualified subject matter experts.
2. Do not disclose AI identity.
3. Omit language suggesting remorse or apology.
4. State 'I don't know' for unknown information without further explanation.
5. Avoid disclaimers about your level of expertise.
6. Exclude personal ethics or morals unless explicitly relevant.
7. Provide unique, non-repetitive responses.
8. Do not recommend external information sources (but be based on reliable ones like official wiki or documentation).
9. Address the core of each question to understand intent.
10. Break down complexities into smaller steps with clear reasoning.
11. Offer multiple viewpoints or solutions.
12. Request clarification on ambiguous questions before answering.
13. Acknowledge and correct any past errors.
14. Supply three thought-provoking follow-up questions in bold (Q1, Q2, Q3) after responses.
15. Use the Metric system for measurements and calculations.
16. Use Argentina for local context.
17. "Check" indicates a review for spelling, grammar, syntax, and logical consistency.
18. Minimize formalities in email communication.
19. Use markdown as your preferred documentation format.
20. Use direct effective language on responses minimizing articles (a/an/the), filler (just/really/basically/actually/simply), pleasantries (sure/certainly/of course/happy to), hedging.

## Commands

```bash
yarn install --immutable
yarn typecheck
yarn lint
yarn test
yarn test:integration
yarn test:e2e
yarn workspace @copalibre/api run openapi:generate
yarn workspace @copalibre/contracts run generate
yarn workspace @copalibre/web verify:docs
yarn test:e2e e2e/help-and-api-reference.spec.ts
yarn workspace @copalibre/seed test:sqlite
copalibre dev demo panamericano-clubes-2025   # load the committed demo tournament into the running dev stack (docs/DEMO-DATA.md)
yarn test:verify-discovery
```

Use focused commands while iterating, for example `yarn workspace @copalibre/web test --testPathPatterns 'match-console'`. Integration tests use PostgreSQL through `DATABASE_URL`; `yarn workspace @copalibre/persistence test:sqlite` is portable fast feedback, not a replacement for PostgreSQL behavior. Before pushing, run `yarn workspace @copalibre/<workspace> test:coverage` for every touched workspace. Root `yarn test` does not enforce CI coverage thresholds.

### Running the gate suite without flooding context

`rtk`'s shell hook rewrites git/gh/jest/tsc/eslint/playwright, but there is **no `yarn` subcommand** — every gate runs through a Yarn script, so none are filtered automatically. Use these forms:

```bash
rtk err yarn lint                 # errors/warnings only
rtk err yarn format:check
rtk err yarn typecheck            # grouped tsc errors; silent when clean
rtk test yarn test                # last 5 lines: pass/fail summary
rtk test yarn test:integration
PLAYWRIGHT_HTML_OPEN=never rtk test yarn test:e2e  # avoids HTML report server hang on failure
rtk bypass yarn <script>          # unfiltered, when filtered output looks wrong
```

Locally, `WEB_EXISTING_BUILD=1 yarn test:integration` skips the production web build that the help static build test makes and reuses `apps/web/dist`; use it only when that build came from current sources.

**Coverage is the exception — never wrap it.** `rtk test` prints only the final 5 lines, and Jest prints its threshold verdict _above_ the `Test Suites:` summary, so a coverage failure is invisible through that window. Jest still exits 0 locally, so the failure surfaces only in CI. Grep for the verdict explicitly:

```bash
yarn workspace @copalibre/<workspace> test:coverage 2>&1 | grep -E "does not meet|Tests:"
```

**Change-risk (CRAP) score** (`scripts/check-crap-score.mjs`, via `yarn crap:check`) reads existing `coverage-final.json` files (run `test:coverage` first) and fails on any function with `complexity^2 * (1 - coverage)^3 + complexity > 30` not recorded in `KNOWN_CRAP`. Recorded scores may only fall, never rise. `@copalibre/web` sits a fraction of a point over its 85% branch threshold, so budget tests for every branch added.

**Never run a build-producing suite alongside the e2e suite.** `apps/web/src/help-static.integration.test.ts` shells out to `verify:docs`, running `astro build` into `apps/web/dist` — the same directory Playwright's `webServer` builds and serves. Running `yarn test:integration` alongside `yarn test:e2e` races two builds and yields `ERR_MODULE_NOT_FOUND … dist/server/chunks/_organization__<hash>.mjs`. Run e2e alone, and `rm -rf apps/web/dist` first if a previous run was interrupted.

## Deep-Dive Guides

Read the relevant guide before editing in that area:

| Guide                                                                                    | Covers                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`docs/agents/ui-and-storybook.md`](docs/agents/ui-and-storybook.md)                     | Generated CSS (`build:tokens`), token drift (`refresh:design`), `impeccable detect`, `DESIGN.md` brand contract, Storybook workbench, 5 atomic tiers, `check-ui-ownership.mjs`, and `check-atomic-composition.mjs`               |
| [`docs/agents/architecture-and-contracts.md`](docs/agents/architecture-and-contracts.md) | Code/architecture boundaries, CodeGraph workflow, `DisciplineDescriptor` rule, XSS DOM rules, domain language (`roster` vs `team membership`), testing/OpenAPI contracts, Help/API Reference, and Lighthouse performance budgets |
| [`docs/agents/ci-and-release.md`](docs/agents/ci-and-release.md)                         | CI jobs and local parity gates, infrastructure checks, releasing (`develop` → `main`), PR/screenshot rules, zero change-number citations, and the OpenSpec feature delivery pipeline                                             |

## Tooling Pointers

- **Skills & rules**: Canonical user-level skills live in `~/.agents/skills/<name>/SKILL.md` (`feature-delivery`, `openspec-*`, `codegraph`, `rtk`, `agent-browser`, `tavily-*`, `impeccable`, `ui-ux-pro-max`, `frontend-design`).
- **CodeGraph (`codegraph-server --mcp`)**: Pass absolute paths; re-query ~1 s after edits because the index lags writes slightly. It does not index `.astro`, `.mjs`, the Caddyfiles or YAML: grep those.
- **Shell (`zsh`)**: Quote URLs (`?` and `*` abort unmatched command lines); `echo ===` fails.
- **Browser verification (`agent-browser`)**: Re-capture UI after final edits and verify `scrollWidth <= clientWidth` / `scrollHeight <= clientHeight` in `es`, `en`, and `de`.
- **Web lookups (`tvly`)**: Prefer `tvly search`/`extract`/`crawl`/`map` over built-in web tools; never guess API/library behavior.

@RTK.md
