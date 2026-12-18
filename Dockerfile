# syntax=docker/dockerfile:1

# One compilation produces every application role. The runtime image selects a
# role at start, which keeps every role on the same reviewed release version.
# Both Node stages use Alpine: native packages are built against the C library
# of the stage that installs them, so the build and runtime must match.
FROM node:26-alpine AS build

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /app

RUN apk add --no-cache build-base python3 \
    && npm install -g corepack@latest \
    && corepack enable

# Copy root and workspace manifests first so source-only edits reuse the cached
# dependency install layer.
COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn/patches .yarn/patches
COPY apps/api/package.json ./apps/api/package.json
COPY apps/copalibre/package.json ./apps/copalibre/package.json
COPY apps/doctor/package.json ./apps/doctor/package.json
COPY apps/events/package.json ./apps/events/package.json
COPY apps/migrate/package.json ./apps/migrate/package.json
COPY apps/scheduler/package.json ./apps/scheduler/package.json
COPY apps/seed/package.json ./apps/seed/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/worker/package.json ./apps/worker/package.json
COPY packages/auth/package.json ./packages/auth/package.json
COPY packages/contracts/package.json ./packages/contracts/package.json
COPY packages/demo-datasets/package.json ./packages/demo-datasets/package.json
COPY packages/design-tokens/package.json ./packages/design-tokens/package.json
COPY packages/domain/package.json ./packages/domain/package.json
COPY packages/email-delivery/package.json ./packages/email-delivery/package.json
COPY packages/module-catalogue/package.json ./packages/module-catalogue/package.json
COPY packages/module-distribution/package.json ./packages/module-distribution/package.json
COPY packages/object-storage/package.json ./packages/object-storage/package.json
COPY packages/persistence/package.json ./packages/persistence/package.json
COPY packages/realtime/package.json ./packages/realtime/package.json
COPY packages/routing/package.json ./packages/routing/package.json
COPY packages/rules/package.json ./packages/rules/package.json
COPY packages/statistics-refold/package.json ./packages/statistics-refold/package.json
COPY packages/tournament-engine/package.json ./packages/tournament-engine/package.json

RUN --mount=type=cache,id=copalibre-yarn,target=/root/.yarn/berry/cache \
    yarn install --immutable

COPY apps apps
COPY packages packages
# `scripts` are copied because apps/web/scripts are invoked during web build
# and test scripts are referenced across project configs.
COPY scripts scripts
COPY tsconfig.json tsconfig.base.json jest.config.base.cjs jest.esm-mapper.cjs ./

RUN yarn tsc --build tsconfig.json
RUN yarn workspace @copalibre/design-tokens build:tokens
RUN yarn workspace @copalibre/web build
# Keep only runtime dependencies while preserving all workspace links needed by
# the six process roles and the CLI in the final image.
RUN --mount=type=cache,id=copalibre-yarn,target=/root/.yarn/berry/cache \
    yarn workspaces focus --all --production

# Prune strictly dev-only sources, tests, stories, and build metadata before
# copying into runtime, while preserving apps/web/dist/client (served by web-ssr
# for static/health routes and copied into the web stage),
# packages/persistence/dist/test-support/backup-drill.js,
# packages/contracts/openapi/v1.json, packages/module-catalogue runtime data,
# and apps/web/scripts/serve-with-security-headers.mjs.
RUN rm -rf \
        /app/apps/*/src \
        /app/packages/*/src \
        /app/apps/*/.storybook \
        /app/apps/*/.astro \
        /app/apps/*/test \
        /app/apps/*/tests \
        /app/apps/web/integrations \
        /app/apps/web/public \
    && find /app/apps /app/packages -type f \
        \( -name '*.test.*' \
           -o -name '*.spec.*' \
           -o -name '*.stories.*' \
           -o -name '*.tsbuildinfo' \
           -o -name 'tsconfig*.json' \
           -o -name 'jest.config.*' \
           -o -name 'jest.*.cjs' \
           -o -name 'jest.*.ts' \
           -o -name 'vitest*.config.*' \
           -o -name 'astro.config.*' \) \
        -delete

FROM node:26-alpine AS runtime

ENV NODE_ENV=production \
    COPALIBRE_DATA_DIR=/var/lib/copalibre
WORKDIR /app

# npm, npx, corepack and yarn come with the base image and nothing at runtime
# uses them: every role runs with node. Removing them takes their bundled
# dependencies, and the advisories against those, out of the shipped image.
# `apk upgrade` applies the Alpine security updates published after the base
# tag was built, so the release scan does not stop on a fixed advisory the base
# image has not picked up yet. BusyBox has no long options, so chown uses -R.
RUN apk upgrade --no-cache \
    && apk add --no-cache git ca-certificates tini \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
        /opt/yarn* /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
        /usr/local/bin/yarn /usr/local/bin/yarnpkg \
    && mkdir -p /var/lib/copalibre \
    && chown -R node:node /var/lib/copalibre

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/apps ./apps
COPY --from=build --chown=node:node /app/packages ./packages
# The database-setup role runs this; operators of an external database run the same file with psql.
COPY --chown=node:node deploy/postgres/roles.sql ./deploy/postgres/roles.sql

USER node

ENTRYPOINT ["/sbin/tini", "--", "node", "apps/copalibre/dist/container-entrypoint.js"]

# The web role's Caddy is built here, not taken from the official Caddy image,
# because that image's binary carries Go and golang.org/x dependencies with
# fixed advisories. deploy/web/caddy pins the same Caddy release with patched modules.
FROM --platform=$BUILDPLATFORM golang:1.27.5-alpine AS caddy

ARG TARGETOS TARGETARCH
WORKDIR /src
COPY deploy/web/caddy/ ./
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -mod=readonly -trimpath -ldflags '-s -w' -o /out/caddy .

# This stage recreates what it used from the official Caddy image (CA
# certificates, /etc/mime.types, Caddy's config and data directories and
# variables) on the same Alpine release as the runtime image. That image's
# Alpine 3.24 carried a fixed BusyBox advisory Alpine had not yet published for
# arm64. curl and libcap are left out because nothing here uses them.
FROM alpine:3.25 AS web

RUN apk upgrade --no-cache \
    && apk add --no-cache ca-certificates mailcap \
    && mkdir -p /config/caddy /data/caddy /etc/caddy /usr/share/caddy \
    && chmod 1777 /config/caddy /data/caddy

ENV XDG_CONFIG_HOME=/config XDG_DATA_HOME=/data

WORKDIR /srv

EXPOSE 80 443 443/udp 2019

# Installs the binary compiled in the caddy stage. No file capability is needed:
# the web role listens on port 4321, and the Compose gateway, which runs this
# image on port 80, runs as root.
COPY --from=caddy /out/caddy /usr/bin/caddy

COPY --from=build /app/apps/web/dist/client /srv
COPY deploy/web/Caddyfile /etc/caddy/Caddyfile
COPY --chmod=755 deploy/web/entrypoint.sh /usr/local/bin/copalibre-web-entrypoint

ENTRYPOINT ["/usr/local/bin/copalibre-web-entrypoint"]
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
