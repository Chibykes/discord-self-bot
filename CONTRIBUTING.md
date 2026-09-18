# Contributing

Thanks for helping with Bot Console. Read the [README](README.md) disclaimer first. This project uses Discord user-token clients, which violate Discord’s Terms of Service — treat tokens and accounts with extreme care.

## Secrets

- Never commit `.env`, Discord tokens, Telegram credentials, Clerk/Paystack keys, or admin passwords.
- Copy from [`.env.example`](.env.example) only.
- If a secret was ever pushed or shared, revoke and regenerate it immediately.
- Discord/Telegram tokens at rest use `TOKEN_ENCRYPTION_KEY`. Strip tokens from logs and error messages.

## Dev setup

```bash
cp .env.example .env
pnpm install
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm dev
```

App: [http://localhost:8800](http://localhost:8800).

- Fill Clerk keys for `/dashboard` work.
- Set `ADMIN_LOGIN_PASSWORD` and `ADMIN_SESSION_SECRET` for `/admin`.
- Optional: `pnpm redis:up` (Compose service exists; app code does not use Redis yet).
- Clerk webhooks locally: `clerk webhooks listen --forward-to http://localhost:8800/api/v1/webhooks/clerk`.

## Branch and PRs

1. Branch from `master`.
2. Keep PRs small and focused; describe why, not only what.
3. Before opening a PR, run locally:
   - `pnpm lint`
   - `pnpm build` (especially if you touched Prisma, Next config, or server boot)
4. There is **no unit-test suite** yet. Do not invent a large test harness unless the issue asks for it.
5. CI ([`.github/workflows/docker.yml`](.github/workflows/docker.yml)) builds and pushes GHCR images and can deploy on `master` / tags. Avoid merging broken builds.

## Architecture

Follow existing layering:

| Layer | Path | Role |
|-------|------|------|
| Routes | `app/api/v1/**/route.ts` | Thin HTTP adapters |
| Controllers | `server/controllers/` | Request/response shaping |
| Services | `server/services/` | Domain + DB |
| Lib | `server/lib/` | Discord, Telegram, crypto, etc. |
| Client API | `services/` + `lib/api.ts` | Browser → `/api/v1` |

Rules:

- Keep `server/**` server-only (`import "server-only"`). Do not import Discord clients, token crypto, or Prisma into client components.
- Path alias: `@/*` → repo root.
- Prefer matching existing class-based controllers/services and API shapes under `/api/v1/me/*`, `/api/v1/admin/*`, `/api/v1/webhooks/*`.

## Auth

Two separate systems — do not mix them:

| Surface | Guard |
|---------|-------|
| User dashboard / me API | Clerk (`ClerkUser.require()`, `proxy.ts` protect on `/dashboard`) |
| Admin console / admin API | Password login → JWT cookie (`AdminAuth.guard`, Origin CSRF) |

Admin is not a Clerk role. See [docs/clerk.md](docs/clerk.md).

## Database

- Schema changes: edit `prisma/schema.prisma` and create a migration (`pnpm db:migrate`).
- Seed once on first setup (`pnpm db:seed`). Re-seeding overwrites defaults — do not run casually in production. See [docs/db-seed.md](docs/db-seed.md).
- Deploy path uses `prisma migrate deploy` (Compose `migrate` service), not seed on every deploy.

## Bot runtime

Discord websockets live in the **same Next.js Node process** (`BotRuntime` on `globalThis`), resumed from [`instrumentation.ts`](instrumentation.ts).

- Assume **one runtime replica**. Multi-instance or serverless is not safe for live clients unless secondary processes set `RUN_DISCORD_RUNTIME=0` / `RUN_RENEWAL_JOB=0`.
- Details: [docs/bot-runtime.md](docs/bot-runtime.md).

## UI

- User shell: `components/user/`
- Admin shell: `components/admin/`
- Shared primitives: `components/ui/` (shadcn)
- Match existing dark-first layouts and patterns; avoid inventing a parallel design system.

## Questions

Ops (VPS, ports, tunnels, hardening) live under [`docs/`](docs/). Prefer linking or extending those notes over duplicating long guides in the README.
