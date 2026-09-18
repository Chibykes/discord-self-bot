# Bot Console — Project Evolution Report

**Project:** discord-self-bot (product name: Bot Console)  
**Period covered:** ~11 Sep 2026 → 18 Sep 2026 (git history + agent sessions)  
**Audience:** collaborators, ops, future AI agents  

This document narrates how the codebase grew from a local Discord self-bot script into a Next.js console with Clerk users, an admin panel, Paystack credits, encrypted token storage, in-process Discord runtime, and GHCR/Docker deploy on a 1GB VPS. It pairs high-level “why” with concrete issues, fixes, and code references.

Related deeper docs (do not duplicate here):

| Doc | Topic |
|-----|--------|
| [security-hardening-report.md](security-hardening-report.md) | Vulnerability classes + remediations |
| [bot-runtime.md](bot-runtime.md) | Live Discord client lifecycle |
| [clerk.md](clerk.md) | Clerk vs Postgres vs admin auth |
| [db-seed.md](db-seed.md) | Migrate vs seed |
| [app-port-8800.md](app-port-8800.md) | Loopback bind for app port |
| [vps-setup.md](vps-setup.md) | VPS / Caddy / GHCR |
| [README.md](../README.md), [CONTRIBUTING.md](../CONTRIBUTING.md), [AGENTS.md](../AGENTS.md) | Current onboarding |

---

## 1. Executive summary

Bot Console started as a **local Node Discord self-bot** driven by secrets files. After several wipe/rebuild cycles it became an **Express + Prisma** config/API backend, then a **single Next.js 16 app** with:

- Clerk-gated `/dashboard` for end users  
- Password + JWT cookie `/admin` for operators  
- Postgres-backed bots, wallet ledger, deposits, billing config  
- **In-process** Discord self-bot sockets (`BotRuntime` + `instrumentation.ts`)  
- Paystack credit deposits and renewals  
- Token encryption at rest, API masking, rate limits, loopback Docker ports  
- CI builds to **GHCR**; VPS pulls images (build off-box to survive 1GB RAM)

The hardest lessons were not UI polish: **secrets hygiene**, **“Start” that only flipped a DB flag**, **plaintext tokens**, **public Docker ports**, **seed-on-every-migrate**, **Clerk keys at Docker build time**, and **Docker layer cache lying about “fresh” builds**.

---

## 2. Origin: local self-bot and secrets pain

### What existed

Early commits (`90ff351 init`, then `discord-self-bot-v3` rename) were a classic self-bot: load tokens from a secrets file, run clients under PM2, watch guild events, notify somewhere (Discord channel / Telegram).

### Issues faced

1. **Empty / broken config load** — secrets path or parse failures left the process with nothing useful to start.
2. **Credentials in source or easy-to-commit files** — temptation to keep tokens next to code; team moved toward gitignored JSONC secrets.
3. **Throwaway rebuilds** — full-tree deletes (`c62bba1`, `d578995`) reset the “v3” tree when the design shifted.

### Outcome

Secrets moved out of committed TS; JSONC + `strip-json-comments` appeared. That model was later **replaced** by DB-stored (then encrypted) tokens managed through the web UI — `secrets.jsonc` is no longer the product path (README now documents env + DB vault).

---

## 3. Express + Prisma era: configs in a database

### Motivation

A GUI and durable configs beat editing JSON on the server.

### What landed

- `ac021fa` — Express framework; Discord temporarily stripped while backend shape settled  
- `980e3cb` — Prisma + Postgres as source of truth for bot configuration  

### High-level architecture (then)

```text
Admin/API (Express) ──► Prisma ──► Postgres (bot rows)
                              │
                              └── (clients still separate / incomplete)
```

This established the pattern still used today: **HTTP layer → service/domain → Prisma**, with Discord as a side effect of “start,” not the HTTP response itself.

---

## 4. Merge into one Next.js app + Clerk

### Motivation

Split frontend/backend was friction for a single operator product. Work moved to Clerk login/dashboard, then a **single Next app**.

### What landed

| Commit / change | Effect |
|-----------------|--------|
| `da2cdf5` | User auth UI features |
| `9e38c05`, `29f2c23` | Structure + `/api/v1` versioning |
| `ee542f2` | React Query for client data |
| `206963f` | Remove classic `middleware.ts` → Next 16 **`proxy.ts`** |

### Auth model that stuck

Two systems on purpose (documented in [clerk.md](clerk.md)):

| Surface | Who | How |
|---------|-----|-----|
| `/dashboard`, `/api/v1/me/*` | End users | Clerk session |
| `/admin`, `/api/v1/admin/*` | Operators | Shared password → JWT cookie |

Clerk answers **who**; Postgres (`users.clerk_id`) answers **what they own**. Webhook + on-demand `ensureLocalUser` keep rows in sync. Soft-disable on Clerk delete (`disabled=true`), not hard delete of owned data.

### Issue later: Clerk in production Docker

Docker images built without baking `NEXT_PUBLIC_CLERK_*` produced empty publishable keys and client hooks crashing (`useSession` outside a working `ClerkProvider` context). Fix path: build-args for public Clerk keys (`39b420c`), simplify proxy/Clerk wiring (`c77caf1`).

---

## 5. Live Discord runtime: the biggest product gap

### The bug (product, not just code)

Admin/user **Start** originally updated `status` in Postgres and stopped. **No Discord websocket logged in.** Operators thought bots were “running”; nothing watched `guildMemberAdd`.

### The fix (three pieces)

Documented in [bot-runtime.md](bot-runtime.md):

| Piece | Responsibility |
|-------|----------------|
| `server/lib/discord.ts` | One client: login, guild/channel, notify Discord/Telegram, destroy |
| `server/services/bot-runtime.ts` | Process-local registry on `globalThis` (survives HMR) |
| `instrumentation.ts` | After Node boot, `resume()` running bots + start renewal job |

Boot hook (current):

```ts
// instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const runtimeEnabled = process.env.RUN_DISCORD_RUNTIME !== "0";
  if (runtimeEnabled) {
    const { BotRuntime } = await import("@/server/services/bot-runtime");
    await BotRuntime.resume();
  }

  const renewalEnabled = process.env.RUN_RENEWAL_JOB !== "0";
  if (renewalEnabled) {
    const { RenewalService } = await import("@/server/services/renewal");
    RenewalService.start();
  }
}
```

### Design constraints that followed

- Clients **cannot** live only inside a request handler (handler ends; socket must not).  
- Status becomes `running` **only after successful login**, not before.  
- Multi-replica = dual Discord sessions unless secondaries set `RUN_DISCORD_RUNTIME=0` / `RUN_RENEWAL_JOB=0`.  
- Not serverless-safe for the Discord plane.

Milestone commits: `1bb69a0` (Discord integration), `2a26a40` (status / dashboard), later Telegram/target-space (`b05458d`, `d6081a9`).

Port moved **3000 → 8800** (`7a1e8d6`) for deploy/accessibility conventions still used today.

---

## 6. Product surface: bots, billing, templates

Rough feature arc after runtime worked:

1. **Target space** — guild/channel IDs + validation; UI links for finding IDs (`0c1bc93`).  
2. **Telegram notify** alongside Discord.  
3. **Credits model** — schema/seed design, integer subunits via `lib/credits.ts`.  
4. **Paystack deposits** (`38dfba3`) + credit UI refactor (`71a9924`).  
5. **Polish** — bot notes (`df84754`), join message templates (`0f3064a`, `7265da4`), admin billing user adjust UX (`63f4ae3`).

High-level money flow:

```text
User ──► Paystack checkout ──► webhook /api/v1/webhooks/paystack
                                      │
                                      ▼
                              wallet_ledger (+ unique reference)
                                      │
                                      ▼
                         renew / create bot debits credits
```

---

## 7. Security hardening (15 Sep 2026)

Full write-up: [security-hardening-report.md](security-hardening-report.md). Summary of **problems → fixes**:

### Already solid (kept)

- User bot APIs scoped by `userId` (no cross-user IDOR found)  
- Ledger uniqueness / renew cannot go negative  
- Webhook signature verification present  
- `proxy.ts` gating `/dashboard` and `/admin`

### Critical — token vault + admin Bearer

**Problem:** Discord/Telegram tokens stored and returned as plaintext; admin could authenticate with raw password as Bearer (shared secret = full API power, no session hygiene).

**Fix (`79453cb`):**

- `TOKEN_ENCRYPTION_KEY` + `server/lib/token-crypto.ts` (`TokenCrypto`) for at-rest encryption  
- API serializers mask tokens  
- Admin auth cookie JWT only (`lib/admin-auth.ts` / edge verify) — password-as-Bearer removed  

### High — money and disable gaps

**Problem:** Paystack webhook could credit without amount/currency parity; disabled users could still hit `/api/v1/me/*`.

**Fix (`5cd7639`):** assert paid amount/currency; `ClerkUser.require()` rejects disabled users.

### Medium/Low — ops and abuse

**Fix (`a085592`, `6a68c7a`):** renew idempotency, rate limits, CSRF on admin mutating requests, runtime replica flags, compose/env hardening.

---

## 8. Docker, 1GB VPS, and deploy pipeline

### Constraints

Target host: ~1 vCPU / 1GB RAM. Building Next on the VPS OOMs; solution: **build in GitHub Actions**, push to GHCR, VPS only `docker pull` + Compose (`e119673`).

### Dockerfile shape (current idea)

1. **deps** — frozen pnpm install  
2. **builder** — `prisma generate` + `next build` (heap capped; optional `SKIP_TYPECHECK`)  
3. **migrator** — small image, `prisma migrate deploy`  
4. **runner** — Next standalone on port **8800**

### Issues faced and fixes

| Problem | What it took |
|---------|----------------|
| Compose “up” after Dockerfile edits still wrong | Rebuild discipline; later GHCR tags by SHA |
| **Docker build cache** ignoring apparent source changes | Cache invalidation / ARG ordering / understanding BuildKit layers |
| **Seed every migrate** overwriting billing defaults | Migrator CMD = migrate only; one-shot seed documented ([db-seed.md](db-seed.md), `a9bf074`) |
| Prisma CLI / migrator complexity | Slim migrator image |
| Clerk empty in runner | Pass `NEXT_PUBLIC_*` as build args (`39b420c`) |
| Typecheck blowing CI/build | `SKIP_TYPECHECK` escape hatch (`d9887c3`) |

Compose services today: `postgres`, `redis` (infra only — **app TS does not use Redis yet**), `migrate`, `app`.

---

## 9. Network hardening: loopback or get scanned

### Postgres / Redis

Publishing `5432` / `6379` on `0.0.0.0` exposed DB/cache past naive UFW assumptions (`fd2e9e0`). Fix: bind `127.0.0.1:…` in Compose; use SSH tunnel for TablePlus ([postgres-ssh-tunnel.md](postgres-ssh-tunnel.md)).

### App port 8800

After DB lock-down, **nmap still showed 8800 open** ([app-port-8800.md](app-port-8800.md)):

```text
8800/tcp open  sunwebadmin   # actually Next.js
```

Cause: `ports: ["8800:8800"]` → host `0.0.0.0:8800`, plus early `ufw allow 8800`. Anyone could hit HTTP **without** Caddy TLS.

Fix (`e84e2d7`, `d4b529c`):

```yaml
ports:
  - "127.0.0.1:${PORT:-8800}:8800"
```

Caddy reverse-proxies `127.0.0.1:8800`; drop public UFW allow for 8800.

---

## 10. Collaborator docs (current)

Stale README (port 3000, `secrets.jsonc`, “web does not start clients”) was replaced with:

- **README** — product, ToS disclaimer, setup on 8800, auth, layout, scripts, docs index  
- **CONTRIBUTING** — PR/lint, layering, auth/DB/runtime rules  
- **AGENTS** — AI edit map, hard constraints (no Redis wire-up unless asked, no worker split unless asked)

---

## 11. Architecture today (end state)

```text
                    ┌─────────────────────────────────────┐
                    │         Next.js 16 (port 8800)        │
                    │  proxy.ts: Clerk + admin cookie       │
                    ├──────────────┬────────────────────────┤
                    │ /dashboard   │ /admin                 │
                    │ /api/v1/me   │ /api/v1/admin          │
                    └──────┬───────┴──────────┬─────────────┘
                           │                  │
                           ▼                  ▼
                    server/controllers → server/services → Prisma
                           │
                           ├── BotRuntime (globalThis) ──► discord.js-selfbot-v13
                           ├── RenewalService
                           ├── Paystack / Clerk webhooks
                           └── TokenCrypto (encrypt/decrypt)
```

**Stack:** Node 22, pnpm 11, React 19, Prisma 7, Postgres 16, Clerk, Paystack, Winston logs, Compose + GHCR, optional PM2 for non-Docker hosts.

---

## 12. Lessons learned (compressed)

1. **DB status ≠ live socket** — always couple Start to login success + process-local registry.  
2. **Tokens are the crown jewels** — encrypt at rest, never return raw in JSON, never log them.  
3. **Admin password ≠ session** — short-lived cookie JWT beats Bearer-with-password.  
4. **Docker `ports:` without `127.0.0.1` is public** — scan after every Compose change.  
5. **Migrate ≠ seed** — seed once; migrate always.  
6. **1GB VPS cannot build Next** — CI builds, VPS pulls.  
7. **`NEXT_PUBLIC_*` is build-time** — empty Clerk keys = confusing client crashes.  
8. **One Discord runtime replica** — flags for secondaries.  
9. **Layered API** (route → controller → service) scales collaborators better than fat routes.  
10. **Document the scars** (`docs/*`) so the next person does not re-open 8800 or re-seed prod.

---

## 13. Suggested reading order for new collaborators

1. README disclaimer + setup  
2. CONTRIBUTING architecture + auth  
3. [bot-runtime.md](bot-runtime.md)  
4. [clerk.md](clerk.md)  
5. [security-hardening-report.md](security-hardening-report.md)  
6. [vps-setup.md](vps-setup.md) + [app-port-8800.md](app-port-8800.md) if deploying  
7. This report for historical context  

---

*Generated from git history, in-repo docs, and Cursor agent sessions spanning secrets → Express/Prisma → Next/Clerk → runtime → billing → security → Docker/GHCR → collaborator docs.*
