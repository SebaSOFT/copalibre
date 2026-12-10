# help-and-api-docs Specification

## Purpose

Provides self-hosted operators and API integrators with documentation and an interactive,
statically-generated API reference, without depending on a live API fetch at build or runtime and
without shipping an unvalidated pre-1.0 documentation framework unchecked.

## Requirements

### Requirement: Starlight integration is validated by a build-test gate before adoption

The Starlight integration SHALL be validated by an explicit spike with go/no-go criteria (navigation
works, static build succeeds, CSS isolation holds against public/control styling) before any
production documentation content is authored on top of it.

#### Scenario: Spike failure blocks adoption

- **WHEN** the Starlight spike fails any of its go/no-go criteria
- **THEN** production documentation content is not authored on Starlight, and the documented Next.js+Nextra fallback is proposed as a separate change instead

#### Scenario: Spike success unblocks the rest of this capability

- **WHEN** the Starlight spike passes all go/no-go criteria
- **THEN** the remaining `/help/**` and `/help/api-reference/` work in this capability proceeds

### Requirement: OpenAPI reference is a static, versioned artifact

The `/help/api-reference/` route SHALL render from a versioned OpenAPI artifact generated during CI
and copied into the static build, and SHALL NOT fetch a live API at build time or at runtime to
obtain the OpenAPI document.

#### Scenario: Reference works with the API offline

- **WHEN** the documentation site is built and served with no running API instance reachable
- **THEN** `/help/api-reference/` still renders the full reference correctly

### Requirement: Reference renderer runs without a third-party CDN

The `/help/api-reference/` route's rendering UI (the library that renders the OpenAPI artifact into
an interactive reference page) SHALL be served from CopaLibre's own static build, not fetched from a
third-party CDN at runtime, so the page renders correctly on an installation with no internet egress.

#### Scenario: Reference renders with no internet egress

- **WHEN** the documentation site is built and served on a host with no outbound internet access
- **THEN** `/help/api-reference/` still renders the full interactive reference correctly, with no
  failed cross-origin script or stylesheet request

### Requirement: No secrets or internal hosts in static documentation

Static documentation and the generated OpenAPI artifact SHALL NOT contain access tokens, internal
hostnames, private paths, or production example credentials.

#### Scenario: Generated artifact is free of secrets

- **WHEN** the OpenAPI artifact is generated during CI
- **THEN** a scan for token-shaped strings, internal hostnames, and known credential patterns finds none

### Requirement: Every control-panel screen links to matching contextual help

Each control-panel screen SHALL render a visible link to a Starlight help page explaining that
screen's purpose and key data fields, not the help site's homepage. The link SHALL resolve to the
page in the operator's active display language through the help site's locale-prefix routing, and
SHALL end in a trailing slash. The page SHALL describe the screen as it currently behaves;
describing a surface the screen no longer presents SHALL be treated as a defect.

#### Scenario: An operator on the seeding screen reaches seeding-specific help
- **WHEN** an operator viewing the seeding-builder control-panel screen activates its help link
- **THEN** they land on a Starlight page that explains seeding, byes, and the draw constraints this screen enforces — not the help site's homepage or an unrelated screen's page

#### Scenario: A screen with no matching help page fails the build
- **WHEN** a control-panel route component is added or changed without a corresponding `helpPath` pointing at an existing Starlight page under `/help/control/`
- **THEN** the build fails, naming the missing help path, rather than shipping a silently broken or absent help link

#### Scenario: A non-English operator lands on the matching locale's help page
- **WHEN** an operator using the control panel in a language other than English activates a screen's help link
- **THEN** they land on that language's Starlight page for the same screen, not the English default

#### Scenario: An English-language operator sees the unprefixed default page
- **WHEN** an operator using the control panel in English activates a screen's help link
- **THEN** they land on the unprefixed default-locale Starlight page

#### Scenario: A page describing a replaced surface is a defect
- **WHEN** a screen's controls change such that its help page describes affordances the screen no longer offers
- **THEN** the page is updated in the same change that altered the screen, and the documentation lint treats an unclaimed capability as the signal that it was not

#### Scenario: Generated help links contain trailing slashes
- **WHEN** any control-panel screen generates a contextual help link
- **THEN** the resolved path includes a trailing slash (e.g. `/help/control/` or `/help/es/control/`) ensuring direct resolution without reverse-proxy 308 redirect failure

#### Scenario: Dashboard help stays specific to the dashboard
- **WHEN** an operator on the organization dashboard opens contextual help
- **THEN** they reach the dashboard-specific `/help/control/overview/` article in their active help locale, while `/help/control/` remains the general Control panel index

#### Scenario: Why the trailing slash

- **WHEN** a generated help link is followed behind a reverse proxy
- **THEN** it reaches the page without an intermediate redirect loop

### Requirement: Help site documents CLI installation, updating, and every command

The help site SHALL provide a `/help/cli/` section covering how to install CopaLibre, how to update
the framework and its installed modules, and a reference entry for every `copalibre` command,
generated from or checked against the command metadata the CLI's own `--help` renders from. The
updating page SHALL describe the real, non-destructive upgrade sequence rather than describing
`upgrade-check` as a placeholder.

#### Scenario: Every real CLI command has a reference entry

- **WHEN** a `copalibre` subcommand exists in the CLI's command-metadata source
- **THEN** the `/help/cli/` command reference names it, and a build-time check fails if a command is
  missing from the page or a page entry no longer matches a real command

#### Scenario: An operator finds the update path for modules, not just the framework

- **WHEN** an operator reads the `/help/cli/` updating page
- **THEN** it covers both updating the CopaLibre framework itself and updating installed modules
  (`module list --outdated`, `module add <alias>@<range>`), not only one of the two

#### Scenario: The updating page describes a real, gated upgrade sequence

- **WHEN** an operator reads the `/help/cli/` updating page
- **THEN** it names `copalibre upgrade-check --target-version <version>` as a pre-restart gate against
  module incompatibility, not as an unimplemented placeholder

#### Scenario: The upgrade sequence

- **WHEN** an operator reads the updating page
- **THEN** it says to back up, update the checkout or image reference, run `upgrade-check` against
  the target version, then restart

#### Scenario: The reference cannot drift

- **WHEN** a command is added, renamed or removed
- **THEN** the reference fails to match the CLI's metadata rather than silently going out of sync

### Requirement: Help site publishes llms.txt and llms-full.txt

The help site SHALL publish `/llms.txt` (a summary and links to every documentation page) and
`/llms-full.txt` (those pages' content inlined), generated from the real content collection at build
time. Both files SHALL contain English content only, however many interface languages the site
supports.

#### Scenario: llms.txt links resolve to real pages

- **WHEN** the help site is built
- **THEN** `/llms.txt` is produced, and every link it contains resolves to a page that exists in the
  built output

#### Scenario: llms-full.txt contains real page content

- **WHEN** the help site is built
- **THEN** `/llms-full.txt` is produced and contains the content of the documentation pages, not a
  hand-maintained summary that could drift from them

#### Scenario: llms-full.txt stays English as more interface languages are added

- **WHEN** the help site is built with content available in multiple interface languages
- **THEN** `/llms-full.txt` contains only the English content, with no page from any other locale
  included

#### Scenario: The files follow the pages

- **WHEN** a page is added or removed
- **THEN** neither file lists a page that no longer exists or omits one that does

#### Scenario: One predictable language

- **WHEN** the site gains another interface language
- **THEN** the files stay English, for LLM consumption

### Requirement: Help site content is available in all eight supported interface languages

The help site's `/help/` content SHALL be available in every language of the supported-language
contract as a prefixed Starlight locale, with English remaining the unprefixed default that
`llms.txt` and `llms-full.txt` are generated from. Every locale SHALL contain the same pages as
English, and a build-time check SHALL fail, naming each missing locale/page pair, when one does not.

#### Scenario: Every supported language has a reachable help site

- **WHEN** the help site is built
- **THEN** each of the eight supported languages' `/help/` section builds successfully and is
  reachable — English unprefixed, the other seven under their language-code prefix

#### Scenario: Adding a locale never changes what llms.txt/llms-full.txt contain

- **WHEN** a new interface language's help content is added to the site
- **THEN** `/llms.txt` and `/llms-full.txt` continue to reflect English content only

#### Scenario: A locale missing a page fails the build

- **WHEN** an English `/help/**` page exists with no corresponding page under a supported non-English
  locale
- **THEN** the build fails, naming the missing locale and page path, rather than shipping a locale that
  silently falls back to English or 404s for that page

#### Scenario: A new English page requires every locale to add it before the build passes

- **WHEN** a new page is added under the English `/help/**` tree
- **THEN** the build fails for every locale lacking the corresponding translated page, until each adds
  it

#### Scenario: What content and which languages

- **WHEN** the help site is built
- **THEN** the overview, the CLI section and the control-panel section exist in English, Spanish,
  French, Portuguese, Italian, German, Russian and Mandarin Chinese

### Requirement: Help site documents self-hosting across platforms and deployment topologies

The help site SHALL provide a page explaining how to run CopaLibre from source on Linux, macOS, and
Windows, and how to choose between the two supported deployment topologies — a single-host reverse
proxy at the edge, and Kubernetes via the Helm chart.

#### Scenario: An operator new to CopaLibre finds a self-hosting entry point in the help site

- **WHEN** an operator visits the help site looking for how to install and expose CopaLibre
- **THEN** they find a page, linked from the site's top-level navigation, covering per-platform
  prerequisites, running the stack from source, and both deployment topologies with their own
  prerequisites

#### Scenario: An operator on Windows finds the WSL2 requirement before attempting a bare shell run

- **WHEN** a Windows operator reads the self-hosting page's prerequisites
- **THEN** they are told `./copalibre` requires a POSIX shell and to run it from within WSL2 rather
  than PowerShell or `cmd.exe` directly

### Requirement: The repository README links every living documentation file

`README.md` SHALL contain a Markdown link resolving to every file under `docs/`, excluding
`docs/deployment/evidence/**` (point-in-time audit output, not living documentation), either directly
or via a link to a directory containing it. A build-time check SHALL fail, naming every file it finds
unreachable, when this is not the case.

#### Scenario: A new doc file added without a README link fails the build

- **WHEN** a new file is added under `docs/` (outside `docs/deployment/evidence/`) with no
  corresponding link anywhere in `README.md`
- **THEN** the build fails, naming the orphaned file

#### Scenario: A file reachable only via a linked containing directory passes

- **WHEN** `README.md` links a directory under `docs/` rather than one of its files individually
- **THEN** every file inside that directory is considered reachable

#### Scenario: Evidence files are excluded

- **WHEN** a file exists under `docs/deployment/evidence/`
- **THEN** the check does not require it to be linked from `README.md`

### Requirement: Every shipped capability is documented, not every screen
The help site SHALL carry a page for each accepted capability an operator can exercise, whether or not
that capability has a screen of its own. A capability whose accepted specification declares operator-
facing requirements and which no help page claims to document SHALL fail the documentation lint.

A page SHALL declare the capabilities it documents, so the gate compares the specification against what
the documentation asserts rather than against a filename.

#### Scenario: A capability shipped without documentation fails the gate
- **WHEN** an accepted capability declares operator-facing requirements and no help page claims it
- **THEN** the documentation lint fails, naming the capability and the specification path, rather than
  the site building successfully with the gap in it

#### Scenario: A capability with no operator-facing surface needs no page
- **WHEN** a capability's requirements govern only internal behavior an operator never invokes
- **THEN** it is exempt from the gate without an entry having to be added anywhere to excuse it

#### Scenario: Multi-match series is documented
- **WHEN** an operator looks for how to declare a series, schedule its games, correct one of them, or
  read one on a public bracket
- **THEN** the help site explains each, including what an anulled game means and what happens to a
  result recorded offline against one

#### Scenario: Match-grain scheduling is documented as it currently behaves
- **WHEN** an operator reads the scheduling help
- **THEN** it describes placing a match into a slot, not the venue-and-duration surface that preceded it

### Requirement: A help page states the roles it is written for
Each help page SHALL declare which roles can perform what it describes, and SHALL NOT instruct a reader
to use a control their role cannot reach. Where a task requires a role the reader does not hold, the
page SHALL name the role that can perform it rather than describing the control as if it were available.

#### Scenario: A page names its audience
- **WHEN** a reader opens any help page
- **THEN** the page states which roles the task it describes is available to

#### Scenario: A referee is not told to use an organizer's control
- **WHEN** a page describes a task available only to an organization administrator
- **THEN** it names that role as the one who performs it, rather than presenting the control as
  something any reader can open

#### Scenario: Every role has documentation
- **WHEN** the documentation lint runs
- **THEN** every role in the organization and installation taxonomies is named by at least one page, so
  no role ships with nothing written for it

### Requirement: A declared help path resolves to a real page
A control-panel screen's declared help path SHALL be non-empty and SHALL resolve to an existing help
page. An empty path SHALL fail the build exactly as a missing one does.

#### Scenario: An empty help path fails the build
- **WHEN** a control-panel route declares an empty help path
- **THEN** the build fails naming that route, rather than treating the empty string as an opt-out

#### Scenario: The platform-administration console has help
- **WHEN** a super administrator opens the platform-administration console and activates its help link
- **THEN** they land on a page describing organization creation, module installation and super-admin
  administration

### Requirement: An agent-facing authoring contract is published separately from operator help

The help site SHALL publish an English-only authoring guide for a machine reader describing the
shape and meaning of a discipline descriptor and a tournament configuration, with its own
retrievable index distinct from `llms.txt` and `llms-full.txt`, which SHALL keep their current scope
and content. The machine-readable descriptor schema SHALL be served at a stable documentation URL.

#### Scenario: The authoring index is retrievable on its own
- **WHEN** the help site is built
- **THEN** an authoring index is produced containing the authoring guide's content, and it does not
  contain the operator help pages

#### Scenario: The operator-facing files are unchanged
- **WHEN** the help site is built
- **THEN** `llms.txt` and `llms-full.txt` carry exactly the operator documentation they carried before
  the authoring guide existed

#### Scenario: The schema is fetchable and current
- **WHEN** an agent fetches the published descriptor schema URL
- **THEN** it receives the same schema the installation validates against, generated at build time
  rather than hand-copied

#### Scenario: A field's entry says what it does, not only what it is
- **WHEN** an agent reads the authoring guide's entry for any descriptor field
- **THEN** the entry states what that field causes during a competition, so a regulation's clause can be
  mapped onto it

#### Scenario: What the guide covers

- **WHEN** an agent reads the guide
- **THEN** it covers every field, what it governs while a competition runs, which sets are closed
  and why, the win-condition script vocabulary, and the boundary between what a descriptor fixes and
  what a ruleset may override

#### Scenario: The contract without the manual

- **WHEN** an agent needs only the authoring contract
- **THEN** it fetches the authoring index without the operator-facing documentation

#### Scenario: The schema the installation enforces

- **WHEN** an agent validates a candidate
- **THEN** it can fetch the same schema the installation enforces

### Requirement: The authoring guide carries worked transcriptions from real regulations
The authoring guide SHALL include at least two complete transcriptions from published competition
regulations into validating descriptors — one discipline whose matches have two sides and a clock, and
one whose matches produce an ordering rather than a winner — each stating which clause of the regulation
produced which declaration, and which clauses could not be expressed and why.

#### Scenario: Two shapes of competition are worked through
- **WHEN** an agent reads the authoring guide
- **THEN** it finds a full transcription for a two-sided timed discipline and one for a placement
  discipline, not a single example generalized from

#### Scenario: A transcription's output validates
- **WHEN** the descriptor produced by any worked transcription is validated
- **THEN** it passes, so the guide cannot document a mapping the platform would reject

#### Scenario: What could not be expressed is stated
- **WHEN** a regulation contains a rule the descriptor cannot express
- **THEN** the transcription names it and says why, rather than omitting it silently and leaving an
  agent to conclude the mapping was complete

### Requirement: Every role has a manual page derived from the declared mapping
The help site SHALL publish a manual page for each role in the organization and installation taxonomies,
stating what the role can do, what it cannot, what it inherits and from which role, and which
control-panel screens it will see.

The page's statement of what a role can do SHALL be derived from the declared role-to-capability mapping
rather than written independently of it, so documented authority cannot disagree with enforced
authority.

#### Scenario: Each role has a page
- **WHEN** the help site is built
- **THEN** a manual page exists for `admin`, `club-admin`, `tournament-admin`, `referee`, `broadcaster`,
  `viewer` and `super-admin`

#### Scenario: A role page names what it inherits
- **WHEN** a reader opens the page for a role that inherits from another
- **THEN** the page names the inherited role and states that its capabilities are held in addition to
  the role's own, rather than silently listing them as if they were its own

#### Scenario: A role page names what the role cannot do
- **WHEN** a reader opens any role page
- **THEN** it states the notable authority the role does not hold, so a reader can tell "not documented"
  from "not permitted"

### Requirement: Documented authority is gated against enforced authority
The documentation lint SHALL fail when the authority a role page describes and the authority the declared
mapping grants disagree — in either direction. A capability granted but undocumented, and a capability
documented but not granted, SHALL both fail.

#### Scenario: An undocumented capability fails the gate
- **WHEN** a capability is granted to a role and no role page accounts for it
- **THEN** the lint fails naming the role and the capability

#### Scenario: A documented capability that is not granted fails the gate
- **WHEN** a role page claims authority the mapping does not grant
- **THEN** the lint fails naming the claim, because documentation that over-promises authority is the
  more dangerous of the two directions

#### Scenario: Adding a capability fails the build until it is documented
- **WHEN** a new capability is declared and mapped to a role
- **THEN** the build fails until that role's page accounts for it

### Requirement: Comprehensive Documentation of All Tournament Formats

The help site SHALL provide dedicated guide pages under `/help/formats/` explaining the
configuration, seeding, progression, and match mechanics of every supported format.

#### Scenario: An operator reads the Swiss pairing guide
- **WHEN** an operator visits `/help/formats/swiss/`
- **THEN** the guide describes the round generation workflow, how score brackets are paired, and how Strength-of-Schedule tiebreakers rank participants

#### Scenario: The formats covered

- **WHEN** an operator browses `/help/formats/`
- **THEN** there are guides for `single-elimination` and `double-elimination` (with bracket reset),
  `round-robin` (single-leg and home/away), `bracket-groups` (GSL 4-player dual tournament),
  `gauntlet` (stepladder), `swiss` (Dutch pairing, score groups, floaters and byes),
  `custom-bracket` (declarative DAG), and `free-for-all`, `heats`, `ffa-bracket`,
  `ffa-bracket-groups` and `ffa-league`

### Requirement: Standings and Tiebreak Mechanics Guide
The help site SHALL publish a comprehensive reference under `/help/standings/` detailing:
1. All evaluation scopes (`overall`, `head-to-head`, `match-losses`).
2. Recursive sub-tie resolution rules for ties of size $\ge 3$.
3. Strength-of-schedule formulas (Buchholz, Median-Buchholz Cut 1/2, Sonneborn-Berger).
4. Progressive cumulative scores, forfeit penalties, and deterministic seeded random tiebreakers.

#### Scenario: All 8 interface languages provide complete help parity
- **WHEN** the documentation lint runs (`yarn workspace @copalibre/web verify:docs`)
- **THEN** every newly added format and tiebreak help page exists in all 8 supported languages without fallback gaps

### Requirement: Try It sends only the visitor's own token, only to this installation

The interactive API reference's Try It SHALL be available. It SHALL authenticate only with a personal access token the visitor pastes, send its requests only to the installation serving the page and without the session cookie, and SHALL NOT store the token.

#### Scenario: A pasted token authenticates a request

- **WHEN** a visitor pastes a token and sends a request from the reference
- **THEN** the request goes to the page's own origin with `Authorization: Bearer` and that token

#### Scenario: A signed-in operator's session does not ride along

- **WHEN** an operator who is signed in to the control panel sends a request from the reference
- **THEN** the request carries no session cookie

#### Scenario: The token is not kept

- **WHEN** a visitor has sent a request and reloads the page
- **THEN** the token is gone, and none was written to browser storage

### Requirement: The reference carries CopaLibre's look

The API reference SHALL take its fonts, colours and radii from CopaLibre's design tokens and follow the system colour scheme, and SHALL load its fonts from the installation itself.

#### Scenario: The reference reads as the application

- **WHEN** a visitor opens the reference
- **THEN** its text uses the application's body face, its headings the display face and its surfaces the design tokens, and no font is requested from another origin

### Requirement: The reference renders under the strict content security policy

The API reference SHALL render under the content security policy the web role enforces, without that policy allowing `unsafe-eval` and with no request to another origin.

#### Scenario: Opened with the policy enforced

- **WHEN** the reference is opened in a browser that enforces the policy
- **THEN** it renders completely and the browser reports no policy violation

### Requirement: A living document names only help routes that exist

Every `/help/` route that a living repository document cites SHALL be produced by a help page, whether a content page or a standalone page, in English or under a locale prefix, and a build-time check SHALL fail, naming each document and route, when one is not.

#### Scenario: A document cites a page that does not exist

- **WHEN** a living document names `/help/api-reference/` and no page produces it
- **THEN** the check fails, naming the document and the route

#### Scenario: A pattern is not a claim

- **WHEN** a document writes `/help/**` or `/{locale}/help/`
- **THEN** the check does not treat it as a route

### Requirement: The updating help gives the path from each starting release

The `/help/cli/` updating page SHALL give, in every supported interface language, the upgrade steps for an installation created by 1.2.5 or 1.2.6, by 1.2.1 or earlier, and for one a 1.2.x CLI already upgraded, and SHALL describe the backup taken, the PostgreSQL major move, the kept old volume and how to return to it.

#### Scenario: An operator on 1.2.6

- **WHEN** an operator whose installation was created by 1.2.6 reads the updating page
- **THEN** it says to run `copalibre upgrade --self` first and `copalibre upgrade` afterwards, and why running the old CLI's `copalibre upgrade` directly is not enough

#### Scenario: An operator on 1.1.0

- **WHEN** an operator whose CLI has no `upgrade` command reads the updating page
- **THEN** it says to install the new CLI and run `copalibre upgrade` in the installation directory

#### Scenario: Rolling back

- **WHEN** an operator needs to return to the previous release after the upgrade
- **THEN** the page gives the way back while the PostgreSQL 17 volume still exists (the kept Compose file and `.env`) and after the upgrade removed it (restoring the pre-upgrade backup packet into the previous release), with the commands for each

### Requirement: Root AGENTS.md uses progressive disclosure under 15 KB
The repository's root `AGENTS.md` SHALL stay under 15 KB so agent context injection never truncates mandatory working rules, while delegating detailed UI/Storybook, architecture/contracts, and CI/release reference guides to `docs/agents/*.md` linked from both `AGENTS.md` and `README.md`.

#### Scenario: Root AGENTS.md fits within context budget and links deep-dive guides
- **WHEN** an agent or contributor reads `AGENTS.md`
- **THEN** the file size is under 15 KB, retains all mandatory working rules, communication rules, pre-push CI parity checks, and core commands, and links to `docs/agents/ui-and-storybook.md`, `docs/agents/architecture-and-contracts.md`, and `docs/agents/ci-and-release.md`.

### Requirement: README.md and CHANGELOG.md follow OSS documentation standards
`README.md` SHALL provide a scannable OSS structure (header with badges, collapsible Table of Contents, deduplicated Getting Started with accurate Node.js 26 prerequisites, categorized Documentation covering every living `docs/` file, Security, Contributing, and License), and `CHANGELOG.md` SHALL follow Keep a Changelog 1.1.0 with an `[Unreleased]` section tracking changes since the latest tagged release.

#### Scenario: README doc-link and route guards pass after restructuring
- **WHEN** `node scripts/check-readme-doc-links.mjs` and `node scripts/check-doc-routes.mjs` run
- **THEN** every living file under `docs/` (including `docs/agents/*.md`) is reachable from `README.md` and every referenced `/help/` route is valid.

### Requirement: Static help pages and LLM docs advertise runtime public origin and sitemap
Prerendered Starlight documentation pages under `/help/**` across all eight locales SHALL advertise `<link rel="sitemap" href="/sitemap.xml">` rather than `/sitemap-index.xml`. When served by a deployment configured with `COPALIBRE_APP_URL`, static `/help/**` HTML metadata (`canonical`, `hreflang`, `og:url`) and `llms*.txt` links SHALL use the installation's public origin instead of `http://localhost:4321`, while keeping SHA-256 CSP inline hashes valid.

#### Scenario: Built Starlight help pages reference /sitemap.xml instead of /sitemap-index.xml
- **WHEN** the web workspace builds the static Starlight documentation across all eight locales
- **THEN** `/help/**` HTML documents contain `<link rel="sitemap" href="/sitemap.xml">` and omit `/sitemap-index.xml`

#### Scenario: Container startup rewrites build-time origin in static help HTML and llms*.txt
- **WHEN** the `web` container starts with `COPALIBRE_APP_URL=https://play.copalibre.app`
- **THEN** `/help/**` and `/{locale}/help/**` canonical, `hreflang`, and `og:url` metadata and `/llms*.txt` document links use `https://play.copalibre.app` instead of `http://localhost:4321`
- **AND** documentation code blocks containing `http://localhost:4321` remain unchanged

#### Scenario: CSP inline script and style hashes remain valid after origin rewriting
- **WHEN** the `web` container startup rewrites static `/help/**` HTML metadata for `COPALIBRE_APP_URL`
- **THEN** `<meta http-equiv="content-security-policy">` SHA-256 hashes and inline script/style blocks are unmodified and valid in browsers
