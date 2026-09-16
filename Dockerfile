# syntax=docker/dockerfile:1.7
# Target host: Ubuntu 24.04, 1 vCPU, 1GB RAM (+2GB swap). Keep layers small.
ARG NODE_IMAGE=node:22-bookworm-slim
ARG PNPM_VERSION=11.7.0
ARG PRISMA_VERSION=7.10.0

FROM ${NODE_IMAGE} AS base
ARG PNPM_VERSION
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@${PNPM_VERSION} --activate
WORKDIR /app
# Survive flaky/slow registry.npmjs.org (error 23 / TimeoutError).
ENV PNPM_FETCH_TIMEOUT=600000 \
    PNPM_FETCH_RETRIES=5 \
    PNPM_NETWORK_CONCURRENCY=4 \
    NEXT_TELEMETRY_DISABLED=1

# --- deps ---
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# --- build ---
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Placeholders: `next build` may import modules that read these. No DB is contacted.
ENV DATABASE_URL="postgresql://postgres:postgres@postgres:5432/discord_self_bot?schema=public" \
    DIRECT_DATABASE_URL="postgresql://postgres:postgres@postgres:5432/discord_self_bot?schema=public" \
    NODE_OPTIONS="--max-old-space-size=768"
RUN pnpm exec prisma generate \
  && pnpm exec next build

# --- migration toolchain ---
# Self-contained: /opt/prisma holds the CLI, its own node_modules, the schema and the
# config. Nothing is installed into the Next standalone tree, so no symlinks or NODE_PATH.
FROM ${NODE_IMAGE} AS prisma-cli
ARG PRISMA_VERSION
WORKDIR /opt/prisma
RUN npm config set fetch-timeout 600000 \
  && npm config set fetch-retries 5 \
  && npm init -y >/dev/null \
  && npm install --omit=dev --no-audit --no-fund prisma@${PRISMA_VERSION} \
  && npm cache clean --force

# --- runner ---
FROM ${NODE_IMAGE} AS runner
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NODE_OPTIONS="--max-old-space-size=384" \
    PRISMA_HIDE_UPDATE_MESSAGE=1

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/generated ./generated

COPY --from=prisma-cli --chown=nextjs:nodejs /opt/prisma /opt/prisma
COPY --chown=nextjs:nodejs prisma /opt/prisma/prisma
COPY --chown=nextjs:nodejs prisma.config.ts /opt/prisma/prisma.config.ts

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
# /app is root-owned; winston mkdir('logs') needs write here.
RUN mkdir -p /app/logs \
  && chown nextjs:nodejs /app /app/logs \
  && chmod +x /usr/local/bin/docker-entrypoint.sh

USER nextjs
EXPOSE 3000

ENTRYPOINT ["docker-entrypoint.sh"]
