# CI, Infrastructure, Release, and Delivery Pipeline Guide

Deep-dive reference for CI checks, infrastructure guards, releasing, PR requirements, and the OpenSpec feature delivery pipeline. See [`AGENTS.md`](../../AGENTS.md) for mandatory working rules and core commands.

## CI and Infrastructure

Modifying cross-cutting infrastructure files (`docker-compose.yml`, `Dockerfile`, Helm chart in `deploy/helm/`) or other global configuration has cascading effects that are validated by custom repository scripts in `scripts/`. Do not assume an infrastructure change is isolated.

`.github/workflows/ci.yml`'s job ids, if you need to find a failing check directly: `detect-changes`, `guard-coverage`, `license-scan`, `enterprise-readiness-doc-lint` (runs the infra-validation scripts named below), `module-validation`, `third-party-notices`, `contract-tests`, `openapi-contract-lint`, `deploy-smoke-test`.

Before creating or updating a PR, you MUST guarantee the CI will pass by running the baseline monorepo validations locally:

- `yarn lint`
- `yarn format:check`
- `yarn typecheck`
- `yarn test` and/or `yarn test:integration` (for backend)
- `yarn test:e2e` (for frontend)
- `yarn workspace @copalibre/design-tokens scan:forbidden` and `yarn workspace @copalibre/design-tokens check:integrity` (the `forbidden-token-scan` job runs both). The `--cl-*` custom-property namespace is reserved for declared design tokens, so name a component-local property without that prefix, and keep `@media` widths on declared `--cl-breakpoint-*` tokens (`375px`, `768px`, `1024px`, `1440px`).
- `node scripts/check-copy-voice.mjs` (avoid all-uppercase labels in i18n catalogues; let CSS apply uppercase), `node scripts/check-change-number-references.mjs` (rewrite the auto-generated `## Purpose` line whenever `openspec archive` creates a new spec under `openspec/specs/`), `node scripts/check-html-sinks.mjs`, and every `node --test` suite under `scripts/`, `scripts/lib/` and `apps/web/scripts/`
- `node scripts/check-file-size.mjs` (the `enterprise-readiness-doc-lint` job runs it): a tracked production source file over 800 lines, or a test file over 2000, fails unless `KNOWN_OVERSIZED_FILES` in that script records it with a ceiling and a reason. A registered file fails when it grows past its ceiling, and an entry fails when its file is gone or back under the limit. Split a growing file by responsibility first; raising a ceiling needs the reason rewritten to say why the file still holds one responsibility. Generated contracts and translation catalogues are not measured.
- `openspec validate --specs --strict` (the `enterprise-readiness-doc-lint` job runs it): the accepted spec baseline stays strictly valid. Keep a requirement's statement to its normative sentences (under 500 characters) and put examples and cases in scenarios.

Screenshots are never committed: `docs/assets/screenshots/` is ignored and no e2e test writes one.

Crucially, if you modify **any** infrastructure or deployment file, you MUST explicitly run the repository's custom validation scripts locally before committing:

- `node scripts/check-helm-compose-parity.mjs`
- `node scripts/check-enterprise-readiness-docs.mjs`
- `node scripts/check-third-party-notices.mjs`

## Releasing

A release is a `develop` to `main` pull request; merging it runs `.github/workflows/release.yml` (`prepare`, `artifacts`, `verify`, `publish`, `complete`). `release-artifacts.yml` is the one producer of the images, CLI binaries, MCPB bundle and `release-manifest.json`; `publish` is the only job with write access, and it creates the tag by publishing the draft Release. `copalibre-cli-release.yml` is repair-only (`gh workflow run copalibre-cli-release.yml --ref <branch> -f ref=v<version>`). Versions, image tags in `docker-compose.yml`, the Helm chart, the version pins in `docs/` and the help pages (all eight languages) and the `CHANGELOG.md` section are prepared and merged into `develop` first.

- **Release-candidate jobs.** `Deployment E2E`, `Deploy smoke test`, `Release image build` and the TV soak step run only when the pull request targets `main` or the run is a `workflow_dispatch`, so nothing exercises them between releases. The release rehearsal (`release-rehearsal`, `release-rehearsal-publish`) runs on the same runs except a plain push, and `release-readiness` (`scripts/release/check-upgrade-matrix.mjs`) runs on every release-candidate run. Before opening the release pull request, run `gh workflow run ci.yml --ref <branch>` on a branch that holds the release content and fix what it shows; a dispatched run counts as a release candidate.
- **Skipped release jobs hide regressions.** Between releases nothing runs those jobs, and failures pile up behind them: from 2026-10-09 to 2026-11-12 four unrelated regressions accumulated (doctor before the database roles existed, doctor missing a variable, a dev-only heartbeat check in containers, `events` rejecting native sessions). The first dispatch after such a gap shows only the first failure of each job; fix it, dispatch again, and read every job end to end before calling it green.
- **Read the dispatched run, not the previous one.** `gh workflow run` right after `git push` can run the old commit. Compare `gh run view <id> --json headSha` with `git rev-parse HEAD` first.
- **Check every workflow on a pull request, not only `CI`.** `gh pr checks <number>` lists them all (the CLI build check, Helm lint); a red one there blocks the merge just the same.
- **A stacked pull request runs fewer workflows.** One whose base is another PR's branch skips every workflow that triggers only on pull requests to `develop` (the CLI build check among them). Merge the base PR first, or merge the stacked one into the base branch and dispatch on it, and say which in both PR bodies.
- **Try a new CI step's commands against the real target before pushing it.** A deploy smoke step failed in its first command because the page it read (`/control/`) links no stylesheet; running the same commands against the shipped Caddyfile (the performance harness serves it locally) would have shown that in seconds. Release-candidate steps cost a full dispatch to find out otherwise.
- **`mirror.gcr.io` has a per-host quota.** It can answer `Quota exceeded … artifactregistry` for a while and then recover; the job did not fail on code. Rerun it once later before changing registry. GitHub creates Dependabot alerts when the lockfile reaches the default branch, so `scripts/check-dependabot-alerts.mjs` can pass on `develop` and fail the `Release` workflow right after the merge. An alert with no patched version is recorded in `KNOWN_UNPATCHED_ADVISORIES` in that script (package, GHSA, upstream issue, dependency path, runtime exposure) after the owner approves the risk; that needs a second `develop` to `main` pull request, because the script that runs is the one on `main`.
- **No direct Docker Hub pulls in workflows.** Anonymous pulls share one rate limit across GitHub's runners and the Docker Hub token endpoint times out from them, so even an authenticated login is unreliable. Take images from `mirror.gcr.io`: by image name in a job's `services` and in `docker run` steps, through `registry-mirrors` in the daemon's configuration for `docker compose`, and through `buildkitd-config-inline` for BuildKit. A `credentials:` block with an empty secret invalidates the whole job.
- **Rerun only the latest run.** `ci.yml` cancels an in-progress run of the same ref when another starts, so `gh run rerun` on an older run cancels the newer one and leaves cancelled checks on the pull request.
- **Clean-host flow.** `copalibre init` writes placeholder secrets that `doctor` rejects by design, so the `Deployment E2E` job writes its own into the installation's `.env` before `doctor`; `doctor` starts its dependencies with `--pull missing`, never `never`. In Compose, `doctor` depends on `database-setup`, because it connects as the runtime database role that `database-setup` creates.

## Changes and Reviews

Use scoped Conventional Commit subjects, such as `feat(api): add match projection` or `fix(persistence): preserve elapsed clock`. Keep commits narrowly focused. PRs must describe behavior, OpenSpec change ID, tests run, migration/configuration impact, and screenshots for UI changes: before/after pairs of every touched screen at desktop 1440x900 (TV 1920x1080) and mobile 390x844, in Spanish, on the demo dataset ([`docs/DEMO-DATA.md`](../DEMO-DATA.md)). They are attached to the PR body in GitHub's editor, never committed. An agent cannot upload them: it captures them under `.artifacts/screenshots/` (ignored), lists the file paths in the PR body under "UI screenshots", and asks the owner to attach them. A change with no UI (CLI, API, CI) shows the real command output instead. Git ignore rules are authoritative: never force-add anything under `openspec/changes/`, whether active or archived. Commit only accepted specification deltas under `openspec/specs/`. Never commit `.env` files, credentials, or production connection strings. Never insert users, role assignments, password hashes or tokens into a database by hand, not even in development: use a supported command, and if none exists, stop and report the gap instead of working around it.

Every PR that adds or changes catalogue strings lists each key, language, old text and new text in its body. Run `node scripts/list-changed-strings.mjs --compact` and update the PR body (`gh pr edit`) before `git push` so CI's `synchronize` snapshot sees it (`ci.yml` skips `edited`). Every UI PR includes the before/after pairs described above. The release pull request from `develop` into `main` is exempt: its strings were each listed in their own pull request, and the combined list exceeds GitHub's body limit.

Before every commit, run `node --test scripts/lib/component-graph.test.mjs`. When a change alters the web component graph, update the asserted node and edge counts in that same commit and say what changed in the commit message; never grow the test title with a description of the change. Keep the zero-unresolved-import assertion passing.

Tracked content never cites an OpenSpec change by number or numbered directory name, and no tracked file name starts with one: `openspec/changes/` is git-ignored, so a citation points at something a fresh clone does not have. The same holds for a change's planning documents: do not cite a task number or point at a change's design, tasks or proposal file as the source of a rationale. Describe the behavior or the rationale in words (comments, test and story titles, docs, workflow notes, accepted specs). Change ids belong only in branch names, the local change directory, PR descriptions and commit history; `CHANGELOG.md`, database migrations and lockfiles are exempt. `node scripts/check-change-number-references.mjs` enforces this (the `enterprise-readiness-doc-lint` job in `ci.yml` runs it); run it before every commit.

To capture real screens, the demo organization's alias is `panamericano-demo`, so Control opens at `/control/panamericano-demo`. The demo has no leaderboard players, so the public player dialog needs the fixture in `e2e/standings-and-rankings.fixtures.ts`. Starting `apps/api` by hand needs the authentication variables `hybridEnvironment` sets in `apps/copalibre/src/commands/dev-command.ts`.

## Feature Delivery Pipeline

Follow the `feature-delivery` skill (`~/.agents/skills/feature-delivery/SKILL.md`) for the full shape of shipping a change. Proposals must be self-contained: restate every owner decision they rely on with its values and date, and never depend on a published artifact, scratchpad, temporary file, external design export, or any file outside the repository (external articles may be named as sources, with their content restated in the proposal).

The concrete cycle in this repo:

1. Branch one OpenSpec change per branch from `develop`, named `change/00NN-slug`.
2. Implement its tasks, then run the full local gate suite and confirm every one is green before opening a PR against `develop`:
   - every baseline validation listed under [CI and Infrastructure](#ci-and-infrastructure), including design-tokens `scan:forbidden` and `check:integrity`, the `node --test` suites and `openspec validate --specs --strict`;
   - `test:coverage` for each touched workspace, and `yarn crap:check`;
   - the infra validation scripts, if infrastructure files changed.
3. Wait for every required CI check to pass, then wait for explicit merge approval — do not merge a PR on your own initiative, and an earlier approval does not carry forward to the next PR.
4. Once merged, sync `develop`, delete the local and remote feature branches (deleting the remote feature branch may fail harmlessly because GitHub removes it when the PR merges), then archive the change with `openspec archive <change> --yes`, and run `openspec validate --specs --strict`: archiving merges deltas into accepted requirements, and a merged requirement over 500 characters fails CI's strict check, so split it into requirements that each state one behavior before the promotion commit. A promoted capability that no help page claims fails `yarn test` (see [Help and API Reference](architecture-and-contracts.md#help-and-api-reference)).
5. Git ignore rules are authoritative: never force-add active or archived change artifacts. Keep resulting accepted-spec deltas uncommitted on `develop`; on the next feature branch, commit only those `openspec/specs/` deltas first (`docs(openspec): promote NNNN specs into the accepted baseline`). Do not create a standalone PR for promotion. The last change of a queue has no next branch: its promotion is the first commit of the release-preparation branch (see [Releasing](#releasing)). Only then implement the next queued change, unless told to work ahead.
