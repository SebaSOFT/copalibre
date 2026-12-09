# module-distribution Specification

## Purpose

Lets the community author disciplines and tournament profiles and lets operators install them by name
from a curated, reviewed source — safely, and without the project accepting executable code.

## Requirements

### Requirement: Module package format
A module SHALL be a directory containing a manifest declaring its kind (`discipline` or
`tournament-profile`), the artifact document, and optionally media assets.

#### Scenario: A discipline module is recognised
- **WHEN** a directory containing a manifest of kind `discipline` and a descriptor document is inspected
- **THEN** it is identified as a discipline module with its attribution and version

#### Scenario: A malformed manifest is rejected
- **WHEN** a directory lacks a manifest or declares an unknown kind
- **THEN** it is rejected as not a valid module

### Requirement: Installation names a module, not a location

The CLI SHALL install a module by alias and version, resolved against the project's curated module
repository, and an operator SHALL NOT need to know where a module is hosted to install it. When an
exact Git tag is absent but the module's manifest and artifact version are present on the canonical
default branch, resolution SHALL install the satisfying version through manifest verification, with
a non-blocking diagnostic note rather than a tag resolution failure.

#### Scenario: A published module installs by name
- **WHEN** an operator runs the module-add command with a module alias
- **THEN** the module is resolved against the curated repository, fetched, validated and imported, and
  appears in the installed module list

#### Scenario: A version range resolves to the highest satisfying release
- **WHEN** an operator installs an alias with a semver range rather than an exact version
- **THEN** the highest published version satisfying that range is installed

#### Scenario: An invalid module is refused without partial import
- **WHEN** a fetched module fails any validation check
- **THEN** the import is refused and no artifact, asset or database row from that module remains

#### Scenario: Published module without remote Git tag installs via manifest fallback
- **WHEN** an operator requests `copalibre module add rink-hockey` and the upstream repository contains `rink-hockey` version 1.1.0 on its default branch but lacks the explicit Git tag `rink-hockey@1.1.0`
- **THEN** the module is validated against its descriptor manifest, successfully installed into the system, and registered as active without requiring local volume bind mounts or manual Git tagging.

### Requirement: An alternate source is opt-in and explicit
Installing from any source other than the curated repository SHALL require an explicit per-invocation
flag or a configured allow-list entry, and SHALL never be the default or an implicit fallback.

#### Scenario: An unconfigured alternate source is refused
- **WHEN** an operator names a source that is neither the curated repository nor allow-listed, without
  the explicit flag
- **THEN** the installation is refused, stating that an alternate source must be opted into

#### Scenario: A private module installs from an allow-listed source
- **WHEN** an organization allow-lists its internal module repository and installs a module from it
- **THEN** the module is fetched from that source and passes exactly the validation a curated module
  passes

#### Scenario: The source of an installed module is recorded
- **WHEN** installed modules are listed
- **THEN** each one states whether it came from the curated repository or an alternate source

### Requirement: Reserved aliases cannot be claimed or shadowed
A submission to the curated repository SHALL be refused when it claims an alias reserved by the
first-party catalogue, and installation SHALL be refused when the alias is already held by a module of
different attribution.

#### Scenario: A submission claiming a reserved alias fails review
- **WHEN** a pull request proposes a module whose alias the first-party catalogue reserves
- **THEN** the repository workflow fails naming the reserved alias, and the module is never published

#### Scenario: An alternate-source module cannot shadow an installed one
- **WHEN** an operator installs a module from an allow-listed source under an alias already held by a
  module of different attribution
- **THEN** the installation is refused, naming the alias and the attribution of the module holding it,
  and the installed module is left untouched

### Requirement: Validation is identical at import and in review

The same validation SHALL run when importing a module and when a pull request proposes one: manifest
and artifact schema, registry references, ruleset compilation, and asset limits. A discipline's
background images SHALL be JPEG, at most 2560×1440 and 2 MiB each, 1 to 10 of them, each referenced
by its deterministic `modules/<alias>/<version>/<asset-path>` key and matched one-to-one with a
`background` manifest asset.

#### Scenario: A pull request proposing an uncompilable descriptor fails review
- **WHEN** a proposed discipline parses but produces an invalid effective ruleset
- **THEN** the module-repository workflow fails, naming the compilation error

#### Scenario: A module referencing unregistered vocabulary is rejected
- **WHEN** a module references an action, condition or parameter absent from the published registry
- **THEN** validation fails identifying the unregistered identifier

#### Scenario: Assets exceeding declared limits are rejected
- **WHEN** a discipline module includes a background image asset that is not JPEG, exceeds 2560×1440, or
  exceeds 2 MiB
- **THEN** validation fails identifying the offending asset and which limit it exceeded

#### Scenario: A discipline's background image count outside 1-10 is rejected
- **WHEN** a discipline module declares zero background images with `images` present as an empty array,
  or declares more than 10
- **THEN** validation fails identifying the `images` field and the count limit

#### Scenario: The same limits apply at CLI import and at community-repository review
- **WHEN** a discipline module with an oversized or wrong-format background image is submitted to the
  community repository, and separately when the same module is imported locally with `module add`
- **THEN** both paths reject it identically, naming the same offending asset and limit

#### Scenario: Descriptor references and manifest backgrounds disagree
- **WHEN** a discipline's `images` contains a key without a corresponding `background` manifest asset,
  or the manifest declares a background absent from `images`
- **THEN** validation fails identifying the unmatched key or asset before any upload or database write

#### Scenario: Other asset kinds keep their own policy

- **WHEN** a module declares an asset of a kind other than `background`
- **THEN** it is validated by that kind's own declared policy

### Requirement: Core version compatibility is declared and enforced
A module SHALL declare the CopaLibre versions it supports as a semver range, and installation SHALL
be refused when the running version does not satisfy it. The same compatibility check SHALL be
reusable against a version the installation is not yet running, so a pre-upgrade check and
post-install re-verification evaluate compatibility identically to installation itself.

#### Scenario: A module needing a newer core is refused
- **WHEN** a module declares a range the running CopaLibre version does not satisfy
- **THEN** installation is refused, naming the required range and the running version

#### Scenario: A range is resolved to the highest satisfying published tag
- **WHEN** an operator installs a module specifying a semver range rather than an exact tag
- **THEN** the highest published tag satisfying that range is installed

#### Scenario: The same check evaluates a not-yet-running target version
- **WHEN** a caller evaluates an installed module's declared range against a target CopaLibre
  version that is not the version currently running
- **THEN** it reports the same incompatibility (or compatibility) that installation, `module verify`,
  and a pre-upgrade check would each report for that pairing of module and version

### Requirement: Assets are imported into object storage
Media assets SHALL be stored through the object-storage adapter, with the database holding references.

#### Scenario: Assets survive a restore
- **WHEN** an installation is restored from backup
- **THEN** imported module assets are present and referenced correctly

#### Scenario: Assets are reachable from every replica
- **WHEN** a second application replica serves a request for a module asset
- **THEN** it resolves without requiring the module directory on that host

### Requirement: Unsatisfied capabilities are reported at install
Installing a profile whose required capabilities no installed discipline provides SHALL report them and
allow an explicit override.

#### Scenario: A profile installs ahead of its discipline
- **WHEN** an operator installs a profile with unsatisfied required capabilities and confirms the override
- **THEN** the profile is installed and the unsatisfied requirements are recorded

### Requirement: Installed modules can be re-verified and retired
The CLI SHALL re-run validation against installed modules and report versions no started tournament
references. In addition, the CLI SHALL inspect the curated module registry during upgrade workflows
to detect newer published revisions for installed disciplines and profiles, reporting upgrade deltas
and prompting the operator to update them.

#### Scenario: Drift against the registry is detected
- **WHEN** an installed module references an identifier removed from the registry by a core upgrade
- **THEN** the verify command reports it

#### Scenario: A version in use is not offered for retirement
- **WHEN** a started tournament references a discipline version
- **THEN** that version is excluded from the retirable list

#### Scenario: Outdated modules are detected and reported during upgrade
- **WHEN** an operator runs `copalibre upgrade` and an installed module has a higher version published in the curated registry
- **THEN** the upgrade flow reports the version delta (e.g. `1.1.0 -> 1.2.0`) and prompts the operator to update the module.

### Requirement: A module can be scaffolded, validated, and run locally before submission

`copalibre module scaffold <kind> <alias>` SHALL produce a module package (`manifest.json`,
`artifact.json`, an `assets/` directory) that passes the same validation `module add`/`module
verify` apply, packaged as a tagged local Git repository in the layout `fetchModule` already expects
(`<kind-plural>/<alias>/`, tag `<alias>@<version>`). `copalibre module validate-local <path>` SHALL
run that same validation directly against a local directory, without fetching anything.

#### Scenario: A scaffolded module validates without modification

- **WHEN** `copalibre module scaffold` produces a module package
- **THEN** `copalibre module validate-local` run against that package reports it valid, with no
  edits made to the generated files

#### Scenario: A scaffolded module installs through the existing install path

- **WHEN** an operator runs `copalibre module add <alias> --source
  file:///path/to/a/scaffolded/module` against an allow-listed local source
- **THEN** the module installs into the local database through the same code path any other module
  installation uses — no separate local-install mechanism exists

### Requirement: A local module can be submitted to copalibre-modules as a pull request

`copalibre module submit <path>` SHALL fork `copalibre-modules`, copy the local module package into
the fork under `disciplines/<alias>/` or `profiles/<alias>/` on a new branch, push it, and open a
pull request against the upstream repository.

#### Scenario: Submission never modifies the local module package

- **WHEN** `copalibre module submit` runs against a local module package
- **THEN** the local package's `manifest.json`/`artifact.json`/`assets/` are copied, not moved or
  edited, and remain usable for a further local `module add --source` install afterward

### Requirement: A module may be authored through a guided surface as well as scaffolded
A module package MAY be produced by a guided authoring surface in addition to `module scaffold`. A
package produced either way SHALL be indistinguishable to validation, installation and submission: the
same validation applies, the same install path runs, and the same submission flow contributes it.

#### Scenario: An authored package validates identically to a scaffolded one
- **WHEN** `module validate-local` is run against a package produced by the authoring surface
- **THEN** it reports validity on exactly the same terms it reports for a scaffolded package

#### Scenario: Authoring adds no second install mechanism
- **WHEN** a module authored through the surface is installed
- **THEN** it installs through the path `module add` uses, and no authored-module-specific install code
  path exists

#### Scenario: An authored package submits through the existing flow
- **WHEN** an authored package is contributed upstream
- **THEN** `module submit`'s behavior applies unchanged, including that the local package is copied
  rather than moved and remains installable afterward

### Requirement: An installed module's full descriptor document can be fetched
The API SHALL expose an endpoint that returns an installed discipline module's complete
`DisciplineDescriptorDocument` — segment types, event definitions, statistics, rule defaults and
field policies, win condition, and every other declared field — to a caller with the
`copalibre.super-admin` scope. No endpoint SHALL expose this document to a caller without that
scope.

#### Scenario: A super-admin fetches an installed discipline's full document
- **WHEN** a caller with `copalibre.super-admin` requests an installed discipline's document by its
  identifier
- **THEN** the response contains the discipline's complete descriptor document, not only the
  lightweight summary fields `GET /disciplines` already returns

#### Scenario: A caller without super-admin scope is refused
- **WHEN** a caller without `copalibre.super-admin` requests an installed discipline's full document
- **THEN** the API rejects the request

### Requirement: Verification reports module assets stored under another profile or missing
Verifying an installed module SHALL compare each asset's recorded storage profile with the active profile and read each asset through the active storage. A differing profile SHALL fail naming both profiles and object-storage remediation. An unreadable asset SHALL fail without throwing, surfacing its error code and tailoring remediation to the active profile (local directory, volume mount, and permissions for `filesystem`; `COPALIBRE_OBJECT_STORAGE_*` variables for `s3`).

#### Scenario: An asset imported under another profile is reported
- **WHEN** an installed module's asset was recorded under one storage profile and verification runs with a different profile active
- **THEN** verification fails for that asset, names both profiles, and includes object-storage profile remediation

#### Scenario: A missing object is a failure, not a crash
- **WHEN** an asset's record exists but the object is absent from the active storage
- **THEN** verification reports that asset as failed, includes the error code when available without leaking credentials, and continues with the others

#### Scenario: An unreadable object under filesystem storage gives filesystem remediation
- **WHEN** an asset's record matches the active `filesystem` profile but reading the file from disk fails with an OS error
- **THEN** verification reports that asset as failed, includes the error code (such as `ENOENT` or `EACCES`) without leaking paths or credentials, gives filesystem-specific remediation (`COPALIBRE_DATA_DIR`, `copalibre-data` mount, permissions, or re-adding the module), omits `COPALIBRE_OBJECT_STORAGE_*`, and continues with the remaining assets

#### Scenario: An unreadable object under S3 storage gives object-storage remediation
- **WHEN** an asset's record matches the active `s3` profile but reading the object fails
- **THEN** verification reports that asset as failed without throwing, omits credentials or endpoint secrets, includes `COPALIBRE_OBJECT_STORAGE_*` remediation, and continues with the remaining assets

#### Scenario: Matching profile and present object pass
- **WHEN** every asset is recorded under the active profile and readable
- **THEN** verification reports no asset failure
