# Bot Console

One Next.js app for managing Discord self-bot watchers: a Clerk-gated user dashboard, a password-protected admin console, billing/credits (Paystack), and an in-process Discord + Telegram notification runtime.

Collaborators: see [CONTRIBUTING.md](CONTRIBUTING.md). AI agents: see [AGENTS.md](AGENTS.md).

## Disclaimer

**This project violates [Discord’s Terms of Service](https://discord.com/terms).** Automating a normal user account (self-botting / user-token clients) is not allowed. Official Discord bots must use a **bot account** created in the [Discord Developer Portal](https://discord.com/developers/applications).

By using this software you acknowledge that:

- Discord may **disable, lock, or permanently ban** any account used with this tool, without notice.
- You use it **entirely at your own risk**. The authors and contributors provide no warranty and accept **no liability** for bans, data loss, account compromise, or any other damage.
- This repository is for **personal / educational** reference only. Do not use it to spam, harass, scrape, evade bans, or otherwise abuse Discord or other services.
- **Never commit secrets** (tokens, passwords, API keys) to git. Keep them in gitignored files such as `.env`. If a token was ever pushed or shared, **revoke and regenerate it immediately**.

If you need legitimate automation, build a proper Discord **bot** with the official API and libraries (for example `discord.js` with a bot token).

## What it does

- **User dashboard** (`/dashboard`): manage your bots (create, start/stop/pause, renew), wallet/credits, deposits, and activity logs.
- **Admin console** (`/admin`): users, full bot registry, billing rates/deposit methods/bot price, wallet adjustments, and logs.
- **Runtime**: Discord clients watch `guildMemberAdd` and notify via Discord channel and/or Telegram. Clients live in the same Node process as Next.js (see [docs/bot-runtime.md](docs/bot-runtime.md)).

## Stack

- Node.js 22+, [pnpm](https://pnpm.io/) 11
- Next.js 16, React 19, Tailwind 4, shadcn/Radix
- Prisma 7 + PostgreSQL 16
- Clerk (end users), jose JWT cookie (admin)
- Paystack (credit deposits)
- `@trickstarcandina/discordjs-selfbot` (discord.js v14 fork), Telegram (`node-telegram-bot-api`)
- Docker Compose (postgres, redis, migrate, app), optional PM2

Redis is defined in Compose and env, but **not used by application code yet**.

## Requirements

- Node.js 22+
- pnpm 11+
- Docker (for Postgres via Compose), or your own Postgres

## Setup

```bash
cp .env.example .env
pnpm install
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm dev
```

App listens on [http://localhost:8800](http://localhost:8800).

Fill in values from [`.env.example`](.env.example) (Clerk, admin password/session secret, database URLs, Paystack, `TOKEN_ENCRYPTION_KEY`). Do not commit `.env`.

Point the Clerk webhook at `http://localhost:8800/api/v1/webhooks/clerk` for `user.created`, `user.updated`, and `user.deleted`. Locally: `clerk webhooks listen --forward-to http://localhost:8800/api/v1/webhooks/clerk`.

On boot, [`instrumentation.ts`](instrumentation.ts) resumes running Discord clients and starts the renewal job (unless disabled with `RUN_DISCORD_RUNTIME=0` / `RUN_RENEWAL_JOB=0`).

## Auth

| Surface | Mechanism |
|---------|-----------|
| `/dashboard` and `/api/v1/me/*` | Clerk |
| `/admin` and `/api/v1/admin/*` | Shared `ADMIN_LOGIN_PASSWORD` → JWT session cookie |

Admin is **not** a Clerk role. Details: [docs/clerk.md](docs/clerk.md).

## Layout

| Path | Job |
|------|-----|
| `app/` | App Router pages and `/api/v1/*` route handlers |
| `components/` | UI (`admin/`, `user/`, `ui/`, …) |
| `server/` | Server-only domain: controllers, services, lib, middleware |
| `services/` | Client API helpers (axios + React Query) |
| `lib/` | Shared/client-safe helpers (Clerk flags, admin JWT, credits, API client) |
| `prisma/` | Schema, migrations, seed |
| `instrumentation.ts` | Boot: resume Discord clients + renewal job |
| `proxy.ts` | Next 16 request proxy (Clerk + admin cookie) |
| `docs/` | Ops and architecture notes |

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Next dev server on port 8800 |
| `pnpm build` | Generate Prisma client and build |
| `pnpm start` | Production server on port 8800 |
| `pnpm lint` | ESLint |
| `pnpm db:up` / `db:down` | Start/stop Postgres (Compose) |
| `pnpm db:migrate` | Prisma migrate (dev) |
| `pnpm db:deploy` | Prisma migrate deploy |
| `pnpm db:seed` | Seed defaults (once; see [docs/db-seed.md](docs/db-seed.md)) |
| `pnpm db:studio` | Prisma Studio |
| `pnpm redis:up` / `redis:down` | Start/stop Redis (Compose) |
| `pnpm start:pm2` | Build and start via PM2 |

## Docs

| Doc | Covers |
|-----|--------|
| [docs/project-history.md](docs/project-history.md) | How the project evolved; issues faced and fixes |
| [docs/clerk.md](docs/clerk.md) | Clerk users vs local Postgres; admin password session |
| [docs/bot-runtime.md](docs/bot-runtime.md) | In-process Discord clients, resume, lifecycle |
| [docs/db-seed.md](docs/db-seed.md) | First-deploy seed; do not re-seed every deploy |
| [docs/vps-setup.md](docs/vps-setup.md) | VPS, Docker, GHCR, Caddy, Actions |
| [docs/app-port-8800.md](docs/app-port-8800.md) | Bind app to loopback; do not expose 8800 publicly |
| [docs/postgres-ssh-tunnel.md](docs/postgres-ssh-tunnel.md) | Loopback DB/Redis + SSH tunnel |
| [docs/security-hardening-report.md](docs/security-hardening-report.md) | Token vault, admin cookie, Paystack, replicas |

## License

ISC. Provided **as-is**, without warranty of any kind. See disclaimer above.
