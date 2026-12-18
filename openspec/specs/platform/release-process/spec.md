# release-process Specification

## Purpose

Defines how CopaLibre's version is tracked and how a maintainer turns a reviewed `develop` branch into
a published, tagged, stable release with pull-able container images — the mechanism that did not exist
before this capability.

## Requirements

### Requirement: One version for the whole product

Every workspace `package.json`, and the repository root's, SHALL carry an identical version string —
there is one product version, not independently versioned packages, since every package ships together
in the same release images.

#### Scenario: Every package.json agrees

- **WHEN** every `package.json` in the repository (root, every `apps/*`, every `packages/*`) is
  inspected
- **THEN** their `version` fields are all identical

### Requirement: Merging to main is how a release is cut

A release SHALL be cut by opening a pull request from `develop` into `main` and merging it once its
CI is green, with no maintainer step beyond bumping the version before opening that pull request. A
pre-release version SHALL be released the same way and marked as a pre-release throughout.

#### Scenario: Merging a version-bumped develop into main publishes a release

- **WHEN** a pull request from `develop` (carrying a version bump not yet tagged) merges into `main`
- **THEN** a `v{version}` git tag is created, `ghcr.io/sebasoft/copalibre` and
  `ghcr.io/sebasoft/copalibre-web` are pushed tagged with the exact version, and a GitHub Release is
  created

#### Scenario: Merging to main without a version bump is a safe no-op

- **WHEN** a pull request merges into `main` and its version matches a `v{version}` tag that already
  exists
- **THEN** no new tag, image, or GitHub Release is created, and the release workflow completes without
  failing

#### Scenario: A pre-release version is marked as such on GitHub

- **WHEN** a version containing a pre-release suffix (e.g. `0.6.0-preview`) is released
- **THEN** the created GitHub Release is marked as a pre-release (`gh release create ... --prerelease`),
  not a stable release

#### Scenario: No separate release step

- **WHEN** a maintainer releases a bumped version
- **THEN** no manual tag creation, release step or image publish command is required

#### Scenario: What makes a pre-release

- **WHEN** a version carries a hyphen after its numeric core, for example `0.6.0-preview`
- **THEN** it is treated as a pre-release

### Requirement: Release images are published to GHCR

The runtime image and the static web image SHALL be published to `ghcr.io/sebasoft/copalibre` and
`ghcr.io/sebasoft/copalibre-web` respectively, each tagged with the exact released version. A stable
version (no pre-release suffix) SHALL additionally be tagged `latest`. A pre-release version SHALL NOT
move the `latest` tag, so a self-hoster pulling `latest` never silently receives a pre-release build.

#### Scenario: A specific version is pullable

- **WHEN** a release for version `0.2.0` has been cut
- **THEN** `ghcr.io/sebasoft/copalibre:0.2.0` and `ghcr.io/sebasoft/copalibre-web:0.2.0` are pullable
  images

#### Scenario: latest tracks the newest release

- **WHEN** a new version is released after a previous one, and the new version is stable (no
  pre-release suffix)
- **THEN** the `latest` tag on both images updates to point at the new version's image

#### Scenario: A pre-release version does not move latest

- **WHEN** a version carrying a pre-release suffix (e.g. `0.6.0-preview`) is released
- **THEN** `ghcr.io/sebasoft/copalibre:0.6.0-preview` and `ghcr.io/sebasoft/copalibre-web:0.6.0-preview`
  are pushed and pullable, but the `latest` tag on both images is left pointing at whatever it pointed
  to before

### Requirement: Container release artifact
The release workflow `.github/workflows/release.yml` SHALL produce multi-architecture container images supporting both `linux/amd64` and `linux/arm64` architectures, each platform built on a runner of its own architecture without emulation, combined into one image index per image, and tagged with the active product release version.

#### Scenario: Running release image on ARM64 / Apple Silicon
- **WHEN** an operator pulls `ghcr.io/sebasoft/copalibre:2.0.0` on an Apple Silicon or ARM64 Linux host
- **THEN** Docker selects the native `linux/arm64` manifest without platform mismatch warnings or missing image errors.

#### Scenario: The arm64 image is not built under emulation
- **WHEN** the release or a release candidate builds the `linux/arm64` image
- **THEN** the build runs on an arm64 runner, and the published index lists the `linux/amd64` and `linux/arm64` manifests that were built and scanned

### Requirement: Release documentation consistency
Release preparation SHALL review the changelog, product version references, installation and upgrade commands, deployment examples and translated help against the shipping implementation.

#### Scenario: Preparing a release branch
- **WHEN** a maintainer prepares a new product version from develop
- **THEN** all product manifests and deployment release pins agree
- **AND** the changelog covers changes since the preceding release
- **AND** source and binary installation procedures declare their actual prerequisites and working directories
- **AND** translated upgrade procedures preserve persistent data and honor installation version checks

### Requirement: A fresh dependency security audit gates release publication

Before creating a release tag or publishing release images, the release workflow SHALL audit every
workspace's direct and transitive dependencies against current registry and GitHub Dependabot
advisories. An unreviewed open advisory SHALL stop the workflow before any release artifact is
published. A registered unpatched advisory MAY pass only while its fix is unavailable; once one is,
the locked versions and root resolutions SHALL meet the patched floor.

#### Scenario: Vulnerable dependency blocks release publication
- **WHEN** the release workflow is preparing a version that does not have an existing release tag
- **AND** the recursive registry audit reports a security advisory, an open GitHub advisory is not in the reviewed register, or a published fix is not adopted in the lockfile and root resolutions
- **THEN** the workflow fails before creating the tag, pushing images, or creating the GitHub Release

#### Scenario: Reviewed unpatched advisory is recorded before release
- **WHEN** the release workflow finds an open advisory with no upstream patched version
- **AND** the advisory identity, package, dependency path, and runtime blast radius match an explicit reviewed register entry
- **THEN** the workflow records the advisory as reviewed and may continue only if every other security check passes

#### Scenario: Clean dependency graph allows release publication
- **WHEN** the release workflow is preparing a version that does not have an existing release tag
- **AND** the recursive dependency audit reports no security advisories and the GitHub advisory guard reports no unreviewed advisory or unadopted patched floor
- **THEN** the workflow may continue to create the tag and publish its images and GitHub Release

#### Scenario: Existing release tag remains an idempotent no-op
- **WHEN** the version already has a release tag
- **THEN** the release workflow completes as a no-op without auditing or publishing that version again

### Requirement: A runtime peer mismatch fails the dependency guard
The repository SHALL keep a reviewed list of packages whose served runtime assets must match an exact peer
version, and a guard that runs in CI SHALL fail when the locked version of that peer does not satisfy the
package's declared `peerDependencies` range. The list SHALL start with `@imgly/background-removal` and its peer
`onnxruntime-web`. Automated dependency updates SHALL move such a pair together or not at all.

#### Scenario: A lone runtime bump is refused
- **WHEN** a change raises `onnxruntime-web` to a version outside the range `@imgly/background-removal` declares
- **THEN** the guard fails and names both packages, both versions and the declared range

#### Scenario: A matching pair passes
- **WHEN** the locked `onnxruntime-web` satisfies the peer range of the locked `@imgly/background-removal`
- **THEN** the guard passes

#### Scenario: Dependabot groups the pair
- **WHEN** Dependabot proposes an update to either package
- **THEN** its configuration groups `onnxruntime-web` with `@imgly/background-removal`, so no pull request bumps
  the runtime alone

### Requirement: Dependency remediation starts from a current complete inventory

Dependency remediation SHALL enumerate all pages of current open Dependabot alerts and registry advisories at application start, covering all severities, workspaces, development and transitive dependencies. Evidence SHALL identify retrieval time, source revision and default-branch revision. A planning-time snapshot SHALL NOT limit remediation scope. Unavailable or incomplete advisory data SHALL block a clean verdict.

#### Scenario: New advisory appears after planning

- **WHEN** an advisory absent from the proposal snapshot is open when implementation begins
- **THEN** remediation includes it with the same investigation, fix and verification obligations as earlier advisories

#### Scenario: Incomplete or failed advisory retrieval

- **WHEN** authentication, pagination, response validation or registry access fails
- **THEN** the assessment reports incomplete evidence rather than zero advisories or success

### Requirement: Every affected dependency instance is remediated

Remediation SHALL verify every affected locked instance and applicable resolution against advisory ranges, including duplicate versions, supported major lines and development tools. Dependency upgrades, removals and replacements SHALL retain required application behavior. Unresolved vulnerabilities SHALL remain explicit blockers; dismissal, suppression or an accepted-risk record SHALL NOT constitute a fix.

#### Scenario: Duplicate vulnerable transitive dependency

- **WHEN** a patched direct dependency coexists with a vulnerable nested copy or resolution
- **THEN** remediation remains incomplete until each affected instance is patched or safely removed

#### Scenario: No safe published fix exists

- **WHEN** upstream provides no compatible fix and parent upgrade or replacement cannot safely remove the exposure
- **THEN** the report records the affected paths, investigated alternatives and blocker
- **AND** it does not claim all advisories solved or create an unapproved exception

#### Scenario: A dependency has been safely removed

- **WHEN** a dependency is removed from all relevant manifests, resolved paths and shipped/tooling artifacts and behavior verification passes
- **THEN** the report records removal as remediation with evidence rather than treating an absent lock entry as inherently vulnerable or automatically safe

### Requirement: Remediation completion uses refreshed advisory evidence

Before declaring local remediation complete, verification SHALL refresh Dependabot and registry inventories, reconcile additions and reopened alerts, and pass immutable installation, advisory and regression checks for the final source revision. Any later dependency change SHALL invalidate affected evidence. Reports SHALL retain per-alert fix, dependency-path and verification evidence.

#### Scenario: Advisory is disclosed while implementation is in progress

- **WHEN** the final refresh finds a new or reopened applicable advisory
- **THEN** it enters remediation and blocks a clean local verdict until resolved

#### Scenario: All current affected instances are resolved

- **WHEN** final refreshed inventories show no unresolved applicable vulnerability and all required verification passes
- **THEN** the report may declare the checkout remediated at its recorded timestamp and source revision
- **AND** release publication still requires its existing fresh audits

### Requirement: Local remediation and GitHub closure are reported separately

Remediation reports SHALL distinguish vulnerable checkout, verified local fix pending default-branch delivery, removed dependency, unresolved blocker and GitHub-confirmed closure. A passing checkout or merge to a nondefault branch SHALL NOT be reported as GitHub closure. Existing release/merge authorization SHALL remain unchanged.

#### Scenario: Main still contains an older lockfile

- **WHEN** local verification proves a fix but Dependabot reports an open alert against the older default branch
- **THEN** the report records patched-in-checkout and pending-main status with both revisions
- **AND** it does not downgrade the dependency, dismiss the alert or claim default-branch closure

#### Scenario: Default branch has received the approved remediation

- **WHEN** the approved release reaches the default branch and GitHub has processed the updated dependency graph
- **THEN** a fresh API query records each alert's actual state and unresolved or newly opened alerts remain visible
- **AND** the closure check does not itself authorize merging or publishing

### Requirement: Comprehensive security verdict gates publication

Every new release SHALL pass security assurance for its exact source revision and candidate image digests before any image, tag, release or package artifact is publicly published. Static checks SHALL run on every PR; full runtime checks SHALL run for release candidates and explicit security dispatches. Existing fresh dependency audits and tagged-version no-op behavior SHALL remain in force.

#### Scenario: Candidate security evidence is complete

- **WHEN** a release candidate passes all mandatory security controls with matching revision/image evidence and no blocking findings
- **THEN** publication may proceed after existing release gates and fresh advisory checks pass

#### Scenario: Gate is skipped, cancelled or incomplete

- **WHEN** a required security job fails, is skipped/cancelled, produces malformed evidence, or lacks a required manual attestation
- **THEN** publication stops before pushing images, creating tags/releases or publishing packages
- **AND** failure evidence remains available for review

#### Scenario: Evidence describes another revision or image

- **WHEN** security evidence names another commit or candidate image digest
- **THEN** the publisher rejects it and requires checks for the artifacts it would publish

#### Scenario: Publishing job is invoked directly

- **WHEN** release publication runs from a push to main or manual dispatch without trustworthy matching security evidence
- **THEN** it runs the required checks or stops before any public publication
- **AND** it cannot accept an unrelated PR artifact or a caller-supplied success flag as proof

### Requirement: Every published asset matches verified release evidence

Every published installer, CLI binary, MCP bundle and container image SHALL match trusted security evidence for its exact source revision and final artifact digest. Existing-release uploads SHALL match the release tag's commit. New tags SHALL name the verified revision. Manual dispatch and asset repair SHALL enforce the same checks; a version string or upstream success alone SHALL NOT authorize publication.

#### Scenario: Manual CLI dispatch selects another commit with the same version

- **WHEN** a manual CLI release selects a source revision different from the target release tag's commit, even with an identical product version
- **THEN** installer and binary uploads are rejected before any asset changes

#### Scenario: Downstream workflow consumes checked candidates

- **WHEN** the release workflow's publishing job publishes a new version from candidates its earlier jobs built
- **THEN** every asset and image it publishes was built in the same run from the commit it tags, and each digest is compared with the run's release manifest before upload
- **AND** no other workflow is triggered to publish release assets

#### Scenario: Missing asset is rebuilt or repaired

- **WHEN** a release already exists but an installer, binary or bundle must be added or replaced
- **THEN** the publisher requires fresh advisory checks and valid evidence for the exact source and artifact being uploaded
- **AND** rebuilt or post-signing bytes require matching verification before publication

#### Scenario: Existing tag with nothing to publish

- **WHEN** a tagged-version run publishes or replaces no image, asset or package
- **THEN** it remains an idempotent no-op without requiring a new security assessment

### Requirement: Publication tooling is reviewed before credential use

Publication tools and their resolved dependencies SHALL be pinned and included in dependency security audits before publication credentials are exposed to them. Unpinned download-and-execute tooling SHALL NOT run during publication. An unavailable or failing required tooling audit SHALL block publication.

#### Scenario: Publisher would download an unpinned tool

- **WHEN** a publication step would dynamically fetch an unpinned CLI or execute a tool absent from the reviewed dependency graph
- **THEN** the gate rejects the publication configuration before credentials are provided

#### Scenario: MCP publication uses verified bytes

- **WHEN** an MCP bundle is published
- **THEN** it is attached to the GitHub Release only, as the bundle whose digest the release manifest records, and no external MCP registry receives it

### Requirement: Security evidence survives failed release checks

Release security checks SHALL retain redacted JSON and Markdown reports for successful and failed runs, with a job-summary verdict and links to control evidence. Evidence SHALL identify the exact tested deployment and scanner scope. Historical reports SHALL not substitute for a current release verdict.

#### Scenario: Runtime probe finds a vulnerability

- **WHEN** a release security probe fails
- **THEN** the CI run retains the redacted reproduction and remediation status even though publication is blocked
- **AND** raw credentials and sensitive runtime data are excluded from retained artifacts

### Requirement: Release notes are grouped by role

Each release section of `CHANGELOG.md` SHALL list breaking changes and upgrade steps first. It SHALL
then group every other change under the role that acts on it: public visitors, organization
administrators, system administrators, integrators and contributors. Each pull request SHALL appear
once in the section.

#### Scenario: A Control panel change
- **WHEN** a release includes a pull request that changes a Control screen
- **THEN** its entry is under "Organization administrators"

#### Scenario: A change two roles meet
- **WHEN** a pull request adds a TV overlay mode that an administrator configures and viewers watch
- **THEN** it is listed once, under the role that configures it

#### Scenario: Tooling changes
- **WHEN** a pull request changes CI, tests or a repository check
- **THEN** its entry is under "Contributors"

### Requirement: Release candidates rehearse the release
Every release candidate SHALL build every artifact the release would publish, with the same build steps the release uses, and SHALL check the publication inputs without publishing anything. A rehearsal failure SHALL fail the release candidate.

#### Scenario: A release step needs a file nothing built
- **WHEN** a release candidate's rehearsal reaches a step whose input was not produced by an earlier step
- **THEN** the rehearsal fails on the release-candidate pull request, before any merge to `main`

#### Scenario: The rehearsal publishes nothing
- **WHEN** a rehearsal finishes
- **THEN** no image was pushed, no tag was created, and no GitHub Release, release asset or registry package was created or changed

### Requirement: A release becomes public only when complete
A new release SHALL build every artifact before publishing any. It SHALL attach every asset to a draft GitHub Release, push the versioned images, and only then publish the Release and its tag. It SHALL move `latest` after the Release is public.

#### Scenario: An asset fails to build
- **WHEN** any artifact of a new version fails to build or scan
- **THEN** no image, tag or published GitHub Release exists for that version

#### Scenario: Publication fails before the Release is public
- **WHEN** a step fails after the draft was created but before it was published
- **THEN** the Release stays a draft, `latest` is unchanged, and re-running the failed job completes the release with the same artifacts

### Requirement: Release work is bounded in time
Every job in the continuous-integration, release, CLI build-check, CLI repair, release-artifact and release-health workflows SHALL declare a time limit. A job that exceeds its limit SHALL fail instead of waiting for someone to cancel it.

#### Scenario: A build stops producing output
- **WHEN** an image or CLI build hangs
- **THEN** its job fails when its time limit passes, and the run reports the failure

### Requirement: A published release is verified complete
After a release, and daily, the repository SHALL check that the newest release has its tag on the recorded commit, is published with the right pre-release flag, holds exactly the expected assets with recorded digests, and has both images for amd64 and arm64 with recorded digests. A failed check SHALL be reported.

#### Scenario: A release lacks an asset
- **WHEN** the newest release is missing an installer, binary, MCP bundle, manifest or checksum file
- **THEN** the completeness check fails and names each missing asset

#### Scenario: The daily check finds an incomplete release
- **WHEN** the scheduled check fails
- **THEN** an open issue names the release and what is missing, and a later failure updates that issue instead of opening another

#### Scenario: `latest` points elsewhere
- **WHEN** the newest stable release's images do not carry the `latest` tag
- **THEN** the completeness check fails

### Requirement: Release workflow structure is checked on every pull request
Every pull request SHALL check that:
- every release and CI job declares a time limit;
- every build step's inputs are produced earlier in the same job;
- publication commands appear only in publishing jobs;
- no workflow publishes from a `workflow_run` trigger;
- the release publishes in the order this specification requires.

#### Scenario: A publishing command is added to the CI workflow
- **WHEN** a pull request adds an image push, release upload or registry publication outside the publishing jobs
- **THEN** the pull request's checks fail and name the workflow and job

#### Scenario: A bundle step is added without its build
- **WHEN** a job runs the MCPB or binary build without first compiling and bundling the CLI in that job
- **THEN** the pull request's checks fail

### Requirement: Exact companion versions are guarded
The dependency guard SHALL fail when a root dependency that must equal the exact version a companion tool depends on differs from it, or when more than one version of it is locked. The root `lighthouse` pin and `@lhci/cli`'s `lighthouse` dependency are such a pair.

#### Scenario: Lighthouse is bumped alone
- **WHEN** the root `lighthouse` version changes while `@lhci/cli` still depends on another exact version
- **THEN** the dependency guard fails and names both versions

### Requirement: The web image compiles Caddy from a locked module
The `web` image SHALL ship a Caddy binary compiled in the image build from a Go module committed to this repository, with every dependency locked by checksum. An advisory in that binary that has a published fix SHALL be resolved by raising the dependency or the Go version rather than by a scan exception.

#### Scenario: The release scan passes without Caddy exceptions
- **WHEN** the release candidate scan checks the `web` image for HIGH and CRITICAL advisories that have a fix
- **THEN** it finds none in the Caddy binary and `.trivyignore.yaml` names no Caddy advisory

#### Scenario: The compiled binary behaves as the upstream release
- **WHEN** the `web` container starts with the shipped Caddyfile
- **THEN** Caddy reports the version named in the module and serves static files, compressed responses and proxied routes

#### Scenario: The module and the base image drift apart
- **WHEN** the module's Caddy minor changes
- **THEN** the performance harness serves the shipped Caddyfile with the official Caddy image of that minor, so nothing compares the module with the `web` stage's base

#### Scenario: The web image's base
- **WHEN** the `web` stage of the Dockerfile is read
- **THEN** it starts from an `alpine` image, not from a Caddy image, and copies in the compiled binary

### Requirement: A failed image scan keeps its reports
The release candidate scan SHALL scan every image on every platform before it fails, and the workflow SHALL keep the scan reports as an artifact when it fails.

#### Scenario: One image has an advisory
- **WHEN** the scan finds a HIGH advisory with a fix in one image and platform
- **THEN** the job fails and names that image and platform, and the run offers a report for each image and platform scanned

#### Scenario: Every image is clean
- **WHEN** no image has such an advisory
- **THEN** the job passes and records the scan evidence for the release verdict

### Requirement: Shipped images carry no resolvable advisory
When a release is prepared, the `copalibre` and `copalibre-web` images SHALL carry no advisory, at any severity, for which the affected package has a published fix.

#### Scenario: Scan at every severity
- **WHEN** the release candidate's images are scanned without a severity filter
- **THEN** no reported advisory names a fixed version

### Requirement: Each platform's scan covers its own image
The release candidate scan SHALL check, for every platform, the image that platform will receive. A report that describes another architecture SHALL fail the scan.

#### Scenario: Only the arm64 image has an advisory
- **WHEN** a HIGH advisory with a fix is in an image's arm64 build and not in its amd64 build
- **THEN** the scan fails and names that image with `linux/arm64`

#### Scenario: The scanner reads the wrong image
- **WHEN** the report requested for arm64 describes an amd64 image
- **THEN** the scan fails for that image and platform, and records no passing evidence
