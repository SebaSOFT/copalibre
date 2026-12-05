<div align="center">
  <img src="copalibre-logo.svg" alt="CopaLibre" width="96" height="96" />

  <h1>CopaLibre</h1>

  <p>
    <strong>Self-hosted tournament management for clubs, leagues, federations, and competitive communities.</strong>
  </p>

  <p>
    <a href="#documentation">Documentation</a>
    ·
    <a href="https://github.com/SebaSOFT/copalibre/issues/new">Report Bug</a>
    ·
    <a href="https://github.com/SebaSOFT/copalibre/issues/new">Request Feature</a>
    ·
    <a href="https://github.com/SebaSOFT/copalibre/releases">Releases</a>
  </p>

  <p>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-AGPL_v3-blue.svg" alt="License: AGPL v3" /></a>
    <a href="https://github.com/SebaSOFT/copalibre/actions/workflows/ci.yml"><img src="https://github.com/SebaSOFT/copalibre/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
    <a href="https://github.com/SebaSOFT/copalibre/releases"><img src="https://img.shields.io/github/v/release/SebaSOFT/copalibre" alt="Release" /></a>
    <a href=".nvmrc"><img src="https://img.shields.io/badge/Node.js-26-339933?logo=node.js&logoColor=white" alt="Node.js 26" /></a>
    <a href="tsconfig.json"><img src="https://img.shields.io/badge/TypeScript-strict-blue" alt="TypeScript strict" /></a>
    <a href="https://glama.ai/mcp/servers/SebaSOFT/copalibre"><img src="https://glama.ai/mcp/servers/SebaSOFT/copalibre/badges/score.svg" alt="Glama" /></a>
  </p>
</div>

<details>
  <summary>Table of Contents</summary>

- [About the Project](#about-the-project)
  - [Built With](#built-with)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Quick Start (Standalone Binary)](#quick-start-standalone-binary)
  - [Contributor / Module-Author Checkout](#contributor--module-author-checkout)
- [Features](#features)
- [Disciplines and Formats](#disciplines-and-formats)
- [Development](#development)
- [Documentation](#documentation)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

</details>

## About the Project

CopaLibre runs the full lifecycle of a real competition — registrations, seeding, fixtures, live results, standings, corrections, and public coverage — as one system you deploy and own. No mandatory hosted account, no vendor lock-in: results and audit history stay on infrastructure you control, under a network-copyleft license that keeps improvements to publicly-run modified versions available to their users.

### Built With

- **Backend & Real-Time:** [NestJS](https://nestjs.com/) + [Fastify](https://fastify.dev/) on [PostgreSQL 18](https://www.postgresql.org/) via [Kysely](https://kysely.dev/)
- **Web & Control Surfaces:** [Astro](https://astro.build/) + [React](https://react.dev/) in strict [TypeScript](https://www.typescriptlang.org/)
- **Rules Engine:** Declarative competition rules powered by [`@sebasoft/neuron-js`](https://github.com/SebaSOFT/neuron-js)
- **Packaging & Deployment:** Single multi-role [Docker](https://www.docker.com/) image driven by the `copalibre` CLI, with [Helm](https://helm.sh/) chart support

## Getting Started

### Prerequisites

- **Self-hosting (standalone binary):** Docker and Docker Compose v2. No Node.js install is required on the host.
- **Building from source or authoring modules:** Node.js 26 (pinned in [`.nvmrc`](.nvmrc)), Corepack, Git, Docker, and Docker Compose v2.

### Quick Start (Standalone Binary)

```bash
curl -fsSL https://github.com/SebaSOFT/copalibre/releases/latest/download/install.sh | bash
export PATH="$HOME/.copalibre/bin:$PATH"
mkdir my-league && cd my-league
copalibre init      # writes a full installation (compose file, .env, marker) into the cwd
# edit .env: PostgreSQL password, COPALIBRE_BOOTSTRAP_TOKEN, OIDC JWKS/issuer/audience,
# browser client ID, one email provider, and GARAGE_RPC_SECRET (openssl rand -hex 32)
copalibre doctor    # validates configuration before anything starts
copalibre start     # docker compose up --detach --wait
copalibre create-admin --organization-alias my-league --organization-name "My League" --email admin@example.com
```

- **Installation auto-detection & module dev:** `init` can run in any directory (separate data/config directories or multiple installations); `doctor`, `start`, `migrate`, and `upgrade-check` detect the target installation from the marker `init` writes, similar to `.git`. `copalibre init --module-dev` adds a `modules-dev/` bind mount for developing a discipline or tournament-profile module against a running instance — see [`docs/MODULES.md`](docs/MODULES.md).
- **Remote CLI:** Managing an instance without direct database access works by generating a personal access token from the control panel preferences screen and running `copalibre login --api-url https://api.example`. Commands such as `statistics-rebuild` and `module add/list/remove/verify` then run over authenticated HTTP.
- **Day-two operations & MCP:** `backup` and `restore` manage compressed, retention-managed data packets; `preflight` checks host prerequisites; `upgrade` and `upgrade-check` verify module compatibility and coordinate automated self-hosted upgrades non-destructively (`copalibre start` applies pending migrations automatically). `copalibre mcp` exposes a local stdio MCP server for AI agents — see [`docs/MCP.md`](docs/MCP.md). The full command reference lives at `/help/cli/commands/` on a running instance.
- **Kubernetes / Helm:** [`deploy/helm/copalibre/`](deploy/helm/copalibre/) provides the Helm chart — see `/help/self-hosting/`'s Option B on a running instance for the `helm install` walkthrough and autoscaling caveats.
- **TLS reverse proxy:** `docker-compose.yml` does not terminate TLS by design — place Caddy or NGINX at the edge (examples in [`deploy/proxy/`](deploy/proxy/)) and verify with `copalibre doctor --check-proxy --proxy-url https://events.example/events/proxy-check`.

Full walkthrough, backup/restore, and persistent-data details: [`docs/self-hosting.md`](docs/self-hosting.md).

### Contributor / Module-Author Checkout

The checkout's `./copalibre` wrapper installs dependencies and compiles the CLI on the host. Run `init` from a separate directory so it does not collide with the repository's `docker-compose.yml`:

```bash
git clone https://github.com/SebaSOFT/copalibre.git
cd copalibre
mkdir my-league && cd my-league
../copalibre init
../copalibre doctor
../copalibre start
../copalibre create-admin --organization-alias my-league --organization-name "My League" --email admin@example.com
```

To run unpublished source changes instead of published images, build both local images from the checkout root first (`docker build --target runtime -t copalibre:local .` and `docker build --target web -t copalibre-web:local .`), then set `COPALIBRE_IMAGE=copalibre:local` and `COPALIBRE_WEB_IMAGE=copalibre-web:local` in the installation's `.env` before starting.

## Features

- **Tournament authoring & registration** — discipline configuration, per-event rule authoring, ruleset versioning, registration review, check-in, and zone/group tournament structures with cross-group promotion.
- **Seeding & bracket builder** — lock/randomize seeds, inspect the exact bracket the fixture engine generated (single/double elimination, round-robin, league, bracket-groups, gauntlet, swiss, custom DAG brackets, and multi-round FFA brackets).
- **Match scheduling** — assign venue, time, and officials to a stage's fixtures from a calendar view; venues and officials managed as their own control-panel resources.
- **Multi-match series** — declare a stage's crosses as a best-of/aggregate series instead of a single match, with each game scheduled in its own slot, series-aware result correction, and standings accounted at the series or match grain per organizer choice.
- **Explainable standings** — every ranking exposes the tiebreak comparator that decided it, rendered from the same trace the rules engine produced — never a hidden calculation.
- **Live match console** — real-time event recording, idempotent commands, clock/timer control, and audited result correction instead of silent overwrites.
- **Offline-resilient by design** — every console action writes ahead to a durable client-side queue before it is sent, surviving hard refreshes and draining automatically through the same validation path when connectivity returns.
- **Public leaderboards, match reports, and player careers** — tournament-wide statistic tables, per-match event timelines and rosters, and a player's cross-tournament history, reusing the same standings/statistics engine driving the control panel.
- **Matches view** — filterable card list of a tournament's matches (venue, clock, latest event, zone/series context), with a one-line tiebreak summary publicly and full comparator trace for authorized organizers.
- **Roles & permissions** — organization-scoped RBAC, server-enforced independent of the UI.
- **Audit trail** — every mutation, refused attempt, and sensitive read recorded centrally against a declared action vocabulary and reviewable in the control panel.
- **Data ownership** — reviewed CSV import/export keyed by stable aliases, not raw IDs, plus a one-document JSON export of a tournament's full configuration (never results or personal data).
- **Public coverage** — schedules, live outcomes, brackets, and standings, separate from operator controls.
- **Platform administration** — installation-wide super-admin console to create organizations, inspect live platform health/diagnostics (database latency, transactional outbox status, SSE telemetry, object storage), and install, verify, and remove modules; organization admins see their own storage usage.
- **Club administration & self-service** — club representatives manage member directories, affiliations, and submit match rosters for organizer review.
- **Visual identity & foreground isolation** — browser-local neural foreground cutout and chamfered cropping for emblems and participant photos with zero third-party data transmission.
- **Self-hosted deployment** — one Docker image runs every process role; the `copalibre` CLI handles init, health checks (`doctor`), start, admin bootstrap, data diagnostics/repair, and verified backup/restore.

## Disciplines and Formats

A competition is two independently versioned, attributed JSON documents — never code — so adding a sport is a data submission, not a patch: a **discipline** (segments, events, statistics, scoring, available formats) and a **tournament profile** (stages, formats, points, tiebreak order). Author either by hand, through a guided control-panel wizard, or programmatically via an AI agent talking to `copalibre mcp`'s discipline-authoring contract. See [`docs/MODULES.md`](docs/MODULES.md).

- **Seeded today:** **football**, **tennis**, and **battle-royale**.
- **Supported duel formats:** `single-elimination`, `double-elimination` (with bracket reset), `round-robin` (single-leg and home/away), `league`, `bracket-groups` (GSL 4-player dual tournament), `gauntlet` (stepladder ascending bracket), `swiss` (Dutch pairing system), and `custom-bracket` (declarative DAG).
- **Supported placement formats:** `free-for-all`, `heats`, `ffa-bracket`, `ffa-bracket-groups`, and `ffa-league` (multi-division).
- **Supported tiebreak scopes:** `overall`, `head-to-head`, and `match-losses`, evaluated alongside Strength-of-Schedule metrics (Buchholz, Median-Buchholz, Sonneborn-Berger), progressive cumulative scores, and audited forfeit handling.

## Development

Yarn 4 workspaces monorepo targeting Node 26. Applications live in `apps/` (`api`, `web`, `events`, `worker`, `scheduler`, `migrate`, `doctor`, `copalibre` CLI); framework-free domain and infrastructure code lives in `packages/` (`domain`, `rules`, `persistence`, `tournament-engine`, `contracts`, `design-tokens`, `routing`, `realtime`, `auth`, `module-catalogue`).

```bash
yarn install --immutable
yarn typecheck
yarn lint
yarn test
yarn test:integration   # requires PostgreSQL via DATABASE_URL
yarn test:e2e
```

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the contributor guide and [`AGENTS.md`](AGENTS.md) for mandatory working rules, gates, and deep-dive architecture guides. Every change is planned and tracked as an OpenSpec proposal in [`openspec/`](openspec/) before implementation — read the active change before editing.

## Documentation

### Deployment & Operations

- [`docs/self-hosting.md`](docs/self-hosting.md) — deployment, persistent data, backup/restore
- [`docs/deployment/kamal.md`](docs/deployment/kamal.md) — deploying the same container images to plain managed VMs over SSH with Kamal
- [`docs/deployment/enterprise-kubernetes.md`](docs/deployment/enterprise-kubernetes.md) — HA, autoscaling, and the evidence gate behind an "enterprise-ready" claim
- [`docs/deployment/community-modules.md`](docs/deployment/community-modules.md) — publishing and installing community discipline/profile modules
- [`docs/deployment/reverse-proxy/`](docs/deployment/reverse-proxy/) — Caddy and NGINX reverse-proxy examples

### Authoring & Integration

- [`docs/MODULES.md`](docs/MODULES.md) — discipline and tournament-profile authoring
- [`docs/MCP.md`](docs/MCP.md) — `copalibre mcp`, its tool set, and how an AI agent connects
- [`docs/AUTH.md`](docs/AUTH.md) — JWT/OIDC authentication contract
- [`docs/BROADCAST-TV.md`](docs/BROADCAST-TV.md) — the `/tv/` kiosk/overlay surface and device-token pairing
- `/help/` and `/help/api-reference/` on a running instance — operator help and the interactive, fully static OpenAPI reference (no live-API or internet dependency; Try It uses a personal access token)

### Security & Compliance

- [`docs/security/README.md`](docs/security/README.md) — security gate: controls, findings, exceptions, and the release verdict
- [`docs/security/attack-surface.md`](docs/security/attack-surface.md) — entry points, uploads, outbound connections, and trust-boundary review
- [`docs/security/reviews.md`](docs/security/reviews.md) — evidence behind the security attestations
- [`docs/security/dependency-remediation.md`](docs/security/dependency-remediation.md) — patched dependency advisories and release closure tracking
- [`docs/security/incident-response.md`](docs/security/incident-response.md) — security alerts and response runbook
- [`docs/security/assessment-2026-11.es.md`](docs/security/assessment-2026-11.es.md) — security assessment, findings, and pending actions (Spanish)
- [`docs/DEPENDENCY-SECURITY-INCIDENTS.md`](docs/DEPENDENCY-SECURITY-INCIDENTS.md) — incident register contract and maintainer evidence workflow

### Testing, i18n & Design Reviews

- [`docs/TESTING.md`](docs/TESTING.md) — testing conventions
- [`docs/DEMO-DATA.md`](docs/DEMO-DATA.md) — loading a realistic demo tournament into a development stack with `copalibre dev demo`
- [`docs/SCREEN-STORY-REVIEW.md`](docs/SCREEN-STORY-REVIEW.md) — operator Storybook coverage, fixture boundaries, responsive review evidence, and deferred UX gaps
- [`docs/reviews/owned-control-coverage.md`](docs/reviews/owned-control-coverage.md) — recursive React story coverage, selected/chrome surfaces, and TV background review
- [`docs/reviews/`](docs/reviews/) — design system and operational surface review evidence
- [`docs/i18n-glossary.md`](docs/i18n-glossary.md) — domain-term glossary and content-accuracy review workflow for translated interface strings
- [`docs/i18n/REVIEW-LEDGER.md`](docs/i18n/REVIEW-LEDGER.md) — human review status for each interface language and catalogue area
- [`docs/release/screen-reader-checklist.md`](docs/release/screen-reader-checklist.md) — optional manual accessibility pass with a results template
- [`docs/research/2026-operator-study/`](docs/research/2026-operator-study/) — bilingual operator navigation tree, moderator script, consent note, and research results templates

### Agent & Contributor Guides

- [`AGENTS.md`](AGENTS.md) — mandatory working rules, core commands, and pre-push CI parity checklist
- [`docs/agents/`](docs/agents/) — progressive-disclosure deep dives:
  - [`docs/agents/ui-and-storybook.md`](docs/agents/ui-and-storybook.md) — design tokens, Storybook workbench, atomic tiers, and ownership checks
  - [`docs/agents/architecture-and-contracts.md`](docs/agents/architecture-and-contracts.md) — architecture boundaries, domain language, OpenAPI/test contracts, and performance budgets
  - [`docs/agents/ci-and-release.md`](docs/agents/ci-and-release.md) — CI parity gates, release workflow, PR rules, and OpenSpec delivery pipeline
- [`CHANGELOG.md`](CHANGELOG.md) — release history and unreleased changes

## Roadmap

`openspec/changes/` is gitignored — every proposal, active or archived, lives only in a local checkout, never in this file. Run `openspec list` in a checkout to see what is active right now.

Every change is planned as an OpenSpec proposal before implementation — see [`openspec/specs/`](openspec/specs/) for the accepted, currently-implemented capability baseline, which _is_ committed and is the durable record of what has shipped.

## Contributing

[Issues](https://github.com/SebaSOFT/copalibre/issues) are open for questions, bug reports, and proposals. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`AGENTS.md`](AGENTS.md) first — they cover monorepo conventions, the OpenSpec workflow, and what a pull request needs (tests, contract regeneration, coverage) before review.

## Security

See [`docs/security/README.md`](docs/security/README.md) for security controls and [`docs/security/incident-response.md`](docs/security/incident-response.md) for reporting and responding to security issues.

## License

CopaLibre is licensed under the [GNU Affero General Public License v3.0](LICENSE).

If you modify CopaLibre and offer the modified version for use over a network, AGPL-3.0 requires that users of that modified version can receive its corresponding source code. Read the full license text before distributing or deploying modified versions.
