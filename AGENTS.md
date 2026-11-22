# AGENTS.md

Guidance for AI coding agents working in this repository. Humans: see [README.md](README.md) and [CONTRIBUTING.md](CONTRIBUTING.md). Deeper ops notes: [`docs/`](docs/).

## Project

**Bot Console** — Next.js 16 app (port **8800**) with:

- Clerk-gated user dashboard (`/dashboard`, `/api/v1/me/*`)
- Password + JWT admin console (`/admin`, `/api/v1/admin/*`)
- Prisma / Postgres, Paystack credits
- In-process Discord self-bot runtime + Telegram notify (same Node process as Next)

Package manager: **pnpm**. Path alias: `@/*` → repo root.

## Hard constraints

- Never commit, invent, or paste real secrets. Use names from `.env.example` only.
- Do not remove or weaken the Discord ToS disclaimer in the README.
- Do not wire Redis into app code unless the task explicitly asks — Compose defines it; TS does not use it yet.
- Do not split Discord runtime into a separate worker/service unless explicitly requested. Clients belong in `BotRuntime` + `instrumentation.ts`.
- Do not expose Postgres/Redis/app ports beyond loopback in deploy docs without matching existing security guidance.

## Where to edit

| Concern | Location |
|---------|----------|
| Pages | `app/` (dashboard, admin, marketing) |
| HTTP API | `app/api/v1/{me,admin,webhooks,health}/` |
| Controllers | `server/controllers/` |
| Domain / DB | `server/services/` |
| Discord / Telegram / crypto / actions | `server/lib/`, `server/lib/actions/` |
| Per-bot action enablement | `BotAction` + `BotActionService`; handlers gated in `discord.ts` |
| Auth middleware (API) | `server/middleware/` |
| Client fetch + React Query | `services/`, `lib/api.ts` |
| UI | `components/admin/`, `components/user/`, `components/ui/` |
| Schema | `prisma/schema.prisma` + migrations |
| Boot / resume clients | `instrumentation.ts` |
| Edge auth (Clerk + admin cookie) | `proxy.ts` (Next 16 proxy — **not** `middleware.ts`) |

Layering: thin route → controller → service. Keep `server/**` server-only.

## Patterns to match

- Controllers and services are often **classes**; follow neighbors in the same folder.
- Many API routes use `export const dynamic = "force-dynamic"`.
- Credits are integer subunits via `lib/credits.ts` (do not invent a float wallet).
- User auth: `ClerkUser.require()` (and related). Admin auth: `AdminAuth.guard`. **Never cross.**
- Tokens at rest: `TOKEN_ENCRYPTION_KEY` / `server/lib/token-crypto.ts`. Never log raw tokens.
- Prisma client output lives under `generated/prisma`.
- UI: reuse existing shells and shadcn components; dark-first.

## Runtime flags

| Env | Meaning |
|-----|---------|
| `RUN_DISCORD_RUNTIME=0` | Skip Discord resume/start on this process |
| `RUN_RENEWAL_JOB=0` | Skip renewal scheduler on this process |

Default (unset): both run. For a second replica without sockets, disable both on the secondary.

## Verification

- Prefer `pnpm lint` after substantive edits.
- Run `pnpm build` when changing Prisma schema, Next config, instrumentation, or Docker-related entrypoints.
- There is no Jest/Vitest/Playwright suite — do not add one unless asked.
- CI builds Docker images to GHCR; do not assume a separate lint/test workflow exists.

## Out of scope unless asked

- Full VPS / Caddy / GHCR deploy rewrites (see `docs/vps-setup.md`)
- Enabling Redis-backed rate limits or caches
- Rewriting Paystack or Clerk webhooks from scratch
- Replacing self-bot libraries with official bot accounts (product decision)

## Docs map

| File | Use when |
|------|----------|
| `docs/project-history.md` | Evolution, past incidents, why current shape |
| `docs/clerk.md` | User sync, why admin ≠ Clerk |
| `docs/bot-runtime.md` | Start/stop/resume Discord clients |
| `docs/db-seed.md` | Seed vs migrate; first deploy |
| `docs/security-hardening-report.md` | Tokens, CSRF, replicas |
| `docs/app-port-8800.md` | Port binding |
| `docs/postgres-ssh-tunnel.md` | Remote DB access |
| `docs/wireguard-admin.md` | VPN-only `/admin` via WireGuard + Caddy |
