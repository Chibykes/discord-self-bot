FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@11.7.0 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma
COPY prisma.config.ts ./

# Generate only needs a URL present. Runtime URL comes from compose.
ENV DATABASE_URL=postgresql://postgres:postgres@postgres:5432/discord_self_bot?schema=public
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm install --frozen-lockfile \
  && pnpm exec prisma generate

COPY . .
RUN pnpm exec next build \
  && chmod +x docker-entrypoint.sh

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
