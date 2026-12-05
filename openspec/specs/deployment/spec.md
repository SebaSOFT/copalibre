# deployment Specification

## Purpose
Defines container image build caching, runtime image footprint hygiene, and PID 1 signal/process handling requirements for CopaLibre's Docker deployment artifacts.

## Requirements

### Requirement: Docker build caches dependency installation independently of source edits
`Dockerfile` SHALL enable BuildKit (`# syntax=docker/dockerfile:1`), copy root and workspace `package.json` manifests before running `yarn install --immutable` with a BuildKit cache mount, and copy application/package source trees only after dependency installation so source-only edits reuse the cached dependency layer.

#### Scenario: Source file edit reuses cached yarn install layer
- **WHEN** a TypeScript source file under `apps/` or `packages/` changes without modifying `package.json` or `yarn.lock`
- **THEN** `docker build --target runtime .` reuses the cached `yarn install --immutable` layer without re-running package installation.

### Requirement: Production runtime image excludes dev/source files and runs under tini PID 1
The `runtime` stage of `Dockerfile` SHALL exclude TypeScript source directories not needed at runtime, test files (`*.test.*`), Storybook stories (`*.stories.*`), and build metadata (`*.tsbuildinfo`, `tsconfig*.json`) while keeping all six process roles and CLI commands functional under non-root `USER node` wrapped by `tini` as PID 1.

#### Scenario: Runtime image starts all roles cleanly under tini without dev artifacts
- **WHEN** the `runtime` image is built and inspected
- **THEN** `ENTRYPOINT` invokes `/usr/bin/tini -- node apps/copalibre/dist/container-entrypoint.js` as `USER node`
- **AND** no `*.test.*`, `*.stories.*`, or `*.tsbuildinfo` files exist under `/app/apps` or `/app/packages`
- **AND** every process role (`api`, `events`, `worker`, `scheduler`, `web`, `migrate`, `database-setup`, `doctor`) boots and passes health checks.
