# Cutting a release

CopaLibre has one version for the whole product — every workspace `package.json` (and the repository
root's) carries the same version string. The version that matters at runtime lives in
`apps/copalibre/package.json`: it's what the `copalibre` CLI's startup banner and `--version` print,
and it's what `.github/workflows/release.yml` reads to decide what to tag and publish.

## Steps

1. **Bump the version.** Set the same new version in every `apps/*/package.json`, every
   `packages/*/package.json`, and the root `package.json`. There's no script for this yet — it's a
   deliberate, reviewable diff, not an automated bump. Prepare these changes on the feature branch
   for the release-preparation OpenSpec change, named `change/NNNN-slug` per repository convention.
   Update both image tags in
   `apps/copalibre/src/init.ts` and its test expectation, `appVersion` in
   `deploy/helm/copalibre/Chart.yaml`, and `COPALIBRE_VERSION` in
   `.github/workflows/module-validation.yml` alongside the package versions. The Helm chart's
   `version` tracks chart packaging separately from the application's `appVersion`.
2. **Refresh the changelog and documentation.** Run `yarn changelog` after bumping the root version,
   then review `CHANGELOG.md` against the commits since the previous release tag. Update README
   feature descriptions and release-related documentation where behavior has changed.
3. **Validate and merge the preparation branch into `develop`.** Run the repository's required local
   gates, including the deployment validation scripts for Helm metadata changes, and open a PR
   against `develop`. Merge after CI passes and explicit merge approval is given.
4. **Open a pull request from `develop` into `main`.** This PR runs the full CI suite, including the
   end-to-end and deploy-verification chain (`e2e-tests`, `build`, `deployment-e2e`,
   `deploy-smoke-test`) — these are skipped on routine `develop`-targeting PRs and only run for a PR
   targeting `main`, so this is the first time a change gets that full gate. The same PR also runs the
   release rehearsal (see below).
5. **Merge once CI is green and the release is approved.** The merge is a push to `main`, which triggers `release.yml`
   automatically. Nothing else to do.

## What happens automatically on merge

`release.yml` runs on every push to `main` and on manual dispatch. It reads the version from
`apps/copalibre/package.json`. If a `v{version}` git tag already exists, the run stops after the
`prepare` job: a merge to `main` that carries no new version (a hotfix cherry-pick, say) is not a
release, and that is intentional, not a failure.

Otherwise the workflow runs five jobs, in this order:

1. **`prepare`** rechecks registry and Dependabot advisories, runs the static security gate, and
   stops on any failure (see [docs/security/README.md](docs/security/README.md)). A failure here
   publishes nothing.
2. **`artifacts`** calls `.github/workflows/release-artifacts.yml` at the merged commit. It builds
   the two images natively on an amd64 and an arm64 runner, assembles them into one multi-platform
   image index offline, and scans them with Trivy, stopping on a fixable high or critical advisory not
   reviewed in `.trivyignore.yaml`. It also builds the five CLI binaries and the MCPB bundle, and
   writes `release-manifest.json` and `SHA256SUMS`. Nothing is published there, and it holds no
   secrets.
3. **`verify`** downloads every artifact, checks each digest against `release-manifest.json`, and
   records the full security verdict. The reports are kept for 90 days.
4. **`publish`** is the only job with write access and the Smithery key. It runs
   `scripts/release/publish.sh`, which does six steps in order:
   1. create a draft GitHub Release for `v<version>` at the merged commit, with generated notes (a
      draft left over from an earlier run is reused when it targets the same commit);
   2. upload every asset, `release-manifest.json` and `SHA256SUMS`, skipping any asset already
      attached with the same digest;
   3. push the images under the exact version tag, skipping a tag whose index digest already matches;
   4. publish the draft. This creates the tag `v<version>` at the merged commit, and the tag reads
      back as that commit or the step fails. No tag exists before the assets are attached;
   5. for a stable version only, move both `latest` image tags;
   6. publish `copalibre.mcpb` to Smithery.
5. **`complete`** checks the published release against the manifest with
   `scripts/release/verify-release-complete.mjs`: the tag, the draft flag, the asset names and
   digests, the image indexes and, for the newest stable release, the `latest` tags.

Every publish step is idempotent. If a job fails, use "Re-run failed jobs" in the Actions run: the
release finishes with the same artifacts. Artifacts expire after 7 days. After that, a re-run needs
a new run of all jobs from the same commit, and `publish.sh` reuses the draft only when its target
still matches.

Every job declares a `timeout-minutes` limit. A job that calls a reusable workflow cannot declare one,
so the limits sit on the jobs it calls.

## Native builds

Each image platform builds on its own runner: amd64 on `ubuntu-latest`, arm64 on `ubuntu-24.04-arm`.
No step runs under QEMU emulation. `candidate-images.sh assemble` merges the two single-platform
archives offline into one OCI image index, listing amd64 manifests first, then arm64, with the
attestation manifests kept. `images.json` records that index digest, and `publish` and `scan` work on
it as before.

## Release rehearsal

A release candidate is any CI run whose pull request targets `main`, or that is dispatched by hand.
Such a run exercises the release without publishing it:

- **`release-rehearsal`** calls `release-artifacts.yml` at the run's commit. It builds the same artifacts
  as the release, with the same jobs and runners, and holds no secrets.
- **`release-rehearsal-publish`** downloads those artifacts and runs `publish.sh --dry-run`. The dry
  run checks, without network access, that every file exists, each file's digest matches the manifest,
  each image index matches `images.json`, the image refs are well formed, and the pre-release flag is
  right. It prints the commands the release would run. When `v<version>` already exists, it prints a
  notice ("merging would not release") instead of failing.
- **`release-readiness`** runs `scripts/release/check-upgrade-matrix.mjs`. It fails when the newest
  stable tag is missing from the upgrade test matrix in `ci.yml` or from
  `apps/copalibre/src/released-compose-fingerprints.ts`. It needs the full tag history, so its checkout
  uses `fetch-depth: 0`.

The rehearsal does not run on a push to `main`, which is the release itself.

## Release health

`release-health.yml` runs every day at 07:23 UTC and on manual dispatch, where it takes an optional
`version`. It checks the newest published release (by semantic version) with
`verify-release-complete.mjs`:

- when the check fails, it opens an issue titled `Release v<version> is incomplete`, or comments on the
  open one;
- when the check passes, it closes that issue with a comment.

Scheduled runs use the default branch. To repair an incomplete release, see the next section.

## CLI binary releases

The five CLI binaries (`copalibre-linux-x86_64`, `copalibre-linux-arm64`,
`copalibre-windows-x86_64.exe`, `copalibre-macos-x86_64`, `copalibre-macos-arm64`) and the MCPB bundle
(`copalibre.mcpb`) are built by `release-artifacts.yml` during the release, and attached to the GitHub
Release by `publish.sh`. The bundle is also published to Smithery in that step. Each target builds
from the compiled and bundled CLI with `esbuild`, then becomes a Node Single Executable Application
binary (`apps/copalibre/scripts/build-binary.mjs`). The macOS targets build on `macos-latest`, because
codesigning runs only on macOS. The other targets build on `ubuntu-latest`, since `postject` patches the
binary without running it.

`copalibre-cli-release.yml` is repair-only. Nothing starts it on its own. Dispatch it when a
published release lacks an asset, with the tag as `ref`:

```sh
gh workflow run copalibre-cli-release.yml --ref <branch> -f ref=v<version>
```

- `--ref` is the branch the workflow file comes from, so the repair runs the reviewed tooling on it.
- `ref` is the tag. `verify-release-source.mjs --mode repair` refuses the run unless the tag exists and
  names the checked-out commit.
- Tooling comes from the workflow's commit (checked out into `.release-tooling/`). Sources, the audits
  and the builds come from the tag. In a release the two are the same commit.
- Only missing assets are built and attached. Assets already attached are never replaced. The manifest
  and `SHA256SUMS` are rewritten to describe what the release holds.
- The bundle goes to Smithery only when it was missing.
- A release with nothing missing is a no-op: no build, no audit, no upload.

`copalibre-cli-build-check.yml` builds the same targets (without uploading anything) on every pull
request that touches `apps/copalibre`, plus a smoke test on whichever target each runner can execute.
See that workflow file's own comments for the runner-to-target mapping.

## What this does not do

- GitHub Release notes are generated automatically; they do not replace the reviewed `CHANGELOG.md`
  generated from Conventional Commits during release preparation.
- Nothing validates that a version bump is the "correct" major/minor/patch increment — that judgment
  stays with whoever bumps it.
- No workspace package is published to npm. Every package stays private; only the two container images
  are published.
