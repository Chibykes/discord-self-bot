# syntax=docker/dockerfile:1.4
FROM node:22-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@11.7.0 --activate
WORKDIR /app

# --- deps ---
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

ENV DATABASE_URL="postgresql://postgres:postgres@postgres:5432/discord_self_bot?schema=public"
ENV DIRECT_DATABASE_URL="postgresql://postgres:postgres@postgres:5432/discord_self_bot?schema=public"
# Survive flaky/slow registry.npmjs.org (error 23 / TimeoutError).
ENV PNPM_FETCH_TIMEOUT=600000 \
    PNPM_FETCH_RETRIES=5 \
    PNPM_NETWORK_CONCURRENCY=4

# Use pnpm cache mount to drastically speed up repeated builds
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set fetch-timeout 600000 \
    && pnpm config set fetch-retries 5 \
    && pnpm config set network-concurrency 4 \
    && pnpm install --frozen-lockfile

# --- build ---
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="postgresql://postgres:postgres@postgres:5432/discord_self_bot?schema=public"
ENV DIRECT_DATABASE_URL="postgresql://postgres:postgres@postgres:5432/discord_self_bot?schema=public"
ENV NODE_OPTIONS="--max-old-space-size=768"

RUN pnpm exec prisma generate \
  && pnpm exec next build

# --- prisma CLI only (clean dir — never npm install into standalone /app) ---
FROM node:22-bookworm-slim AS prisma-cli
WORKDIR /prisma-cli
RUN npm config set fetch-timeout 600000 \
  && npm config set fetch-retries 5 \
  && npm init -y \
  && npm install --omit=dev prisma@7.10.0 dotenv@17.4.2 \
  && npm cache clean --force

# --- runner ---
FROM node:22-bookworm-slim AS runner
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV NODE_OPTIONS="--max-old-space-size=384"

# Copy standalone app assets
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/generated ./generated
COPY --from=prisma-cli /prisma-cli/node_modules /prisma-cli/node_modules
COPY --chown=nextjs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh

# prisma.config.ts resolves deps from /app/node_modules — link CLI packages there.
RUN mkdir -p /app/node_modules \
  && ln -s /prisma-cli/node_modules/dotenv /app/node_modules/dotenv \
  && ln -s /prisma-cli/node_modules/prisma /app/node_modules/prisma \
  && chmod -R a+rX /prisma-cli /app/node_modules \
  && chmod +x ./docker-entrypoint.sh

USER nextjs
EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
