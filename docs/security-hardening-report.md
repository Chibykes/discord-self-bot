# Security Hardening Report

**Project:** discord-self-bot  
**Date:** 15 September 2026  
**Scope:** Full-application vulnerability review and remediation across auth, secrets, billing, bot runtime, and operations.

This report documents security gaps discovered during a criticality-ordered review, explains each class of risk at a high level, and details what was fixed per severity. It is intended for engineering and ops stakeholders who need both the “why it mattered” and the “what changed.”

---

## Executive summary

The platform stores high-value Discord (and optional Telegram) credentials, runs live self-bot sessions in-process, and credits a wallet via Paystack. Review found that **cross-user bot IDOR was not present** (ownership checks via `userId` were sound), but several systemic gaps could let an attacker:

1. Steal or mass-exfiltrate Discord session tokens  
2. Obtain full admin API power from a single shared password  
3. Abuse payment webhooks or renewal races for free/extra credits  
4. Continue accessing sensitive APIs after account disable  
5. Brute-force admin login or flood Discord logins / join notifications  

Remediation was shipped in severity-ordered commits:

| Severity | Commit | Summary |
|----------|--------|---------|
| **Critical** | `79453cb` | Token vault (encrypt at rest, mask in API) + remove admin password-as-Bearer |
| **High** | `5cd7639` | Paystack webhook amount/currency parity + block disabled users globally |
| **Medium / Low** | `a085592` | Renew idempotency, billing config redact, rate limits, runtime flags, CSRF, compose hardening, env defaults |

---

## Attack surface (context)

```text
Clerk users ──► /api/v1/me/* ──► Postgres (bots, wallet)
                     │
                     └──► BotRuntime (in-process Discord clients)

Admin password ──► cookie JWT ──► /api/v1/admin/* (users, bots, wallet adjust)

Paystack ──► /api/v1/webhooks/paystack ──► wallet credit
Clerk   ──► /api/v1/webhooks/clerk     ──► user sync / disable
```

Highest-value assets: **Discord user tokens**, **admin session**, **wallet balance / ledger**.

---

## What was already solid

Before listing vulnerabilities, these controls were verified and **left intact**:

- User bot APIs scope by `BotService.requireBot` + `userId` (no cross-user IDOR found)
- Deposit double-credit prevented by unique `wallet_ledger.reference`
- Renew cannot drive balance negative (`debit` requires `creditBalance >= amount`)
- Paystack and Clerk webhooks verify signatures before acting
- No `eval`, raw SQL injection surface, SSRF, or file-upload attack paths found
- Next.js 16 `proxy.ts` correctly gates `/dashboard` and `/admin` (not a missing-middleware bug)

---

# Critical

## High-level: why Critical matters

Critical issues allow **immediate, large-scale compromise of the core trust model**: reading or stealing every user’s Discord token, or becoming a full platform administrator without a proper session. One successful Critical exploit typically means account takeover across Discord guilds the stored tokens can access, plus (for admin) arbitrary wallet and bot control.

---

### C1 — Centralized plaintext Discord / Telegram tokens exposed via API

#### Vulnerability (high level)

The product is effectively a **vault of live Discord sessions**. Tokens were stored in PostgreSQL as plain strings and returned in full on bot detail responses to both users and admins. Anyone who could read the DB, intercept an authenticated API response, or trigger XSS / DevTools access on a dashboard session could steal tokens and take over Discord accounts.

#### Detailed aspect

| Item | Detail |
|------|--------|
| **Where** | `bots.discord_token`, `bots.telegram_bot_token`; `AdminUtils.serializeBotDetail`; `GET /api/v1/me/bots/[id]`, admin bot detail |
| **Exploit path** | Auth’d `GET` bot detail → JSON contains raw token; or DB backup / host compromise → mass token dump |
| **Blast radius** | Every connected Discord account; Telegram bot tokens if used |
| **Confidence** | High (code-confirmed) |

#### Fix implemented

1. **API never returns raw secrets** — `serializeBotDetail` returns a masked hint only (`••••` + last 4) plus `hasDiscordToken` / `hasTelegramBotToken` flags. Updates are write-only (blank field keeps existing secret).
2. **Encryption at rest** — `TokenCrypto` (`server/lib/token-crypto.ts`) seals values with AES-256-GCM when `TOKEN_ENCRYPTION_KEY` is set (`enc:v1:` prefix). Runtime decrypts only in memory for Discord/Telegram login. Legacy plaintext rows still open for migration.
3. **UI** — Removed “reveal full token” controls; edit forms no longer hydrate secrets from the API.

#### Ops note

Changing `TOKEN_ENCRYPTION_KEY` makes existing `enc:v1:` rows undecryptable. Treat the key like a vault master password: set once, back up, rotate only with a re-encrypt migration (not built yet).

---

### C2 — Admin login password usable as a long-lived Bearer API key

#### Vulnerability (high level)

Admin authentication accepted `Authorization: Bearer <ADMIN_LOGIN_PASSWORD>` as equivalent to a valid admin session cookie. That turned the human login password into a **god-mode API key** with no separate rotation, no MFA, and no per-admin identity—usable from scripts, CI leaks, or password reuse.

#### Detailed aspect

| Item | Detail |
|------|--------|
| **Where** | `server/middleware/admin-auth.ts` (pre-fix) |
| **Exploit path** | Steal/guess `ADMIN_LOGIN_PASSWORD` → call any `/api/v1/admin/*` (list tokens, adjust wallet, disable users) without cookie |
| **Blast radius** | Entire admin surface: users, bots, billing, logs |
| **Confidence** | High |

#### Fix implemented

- Removed Bearer-password acceptance entirely.
- Admin API now requires a valid **HttpOnly `admin_session` JWT cookie** only (created via `/admin/login`).
- Login password remains for interactive login only—not as an API credential.

---

# High

## High-level: why High matters

High issues do not always equal “one request takes over the world,” but they enable **reliable financial fraud**, **post-disable secret access**, or **easy token theft from the browser**. They are exploitable by authenticated users or anyone who can produce a valid Paystack-signed event, with clear attacker payoff.

---

### H1 — Tokens shipped to the browser (XSS / shared-machine blast radius)

#### Vulnerability (high level)

Even with API auth, returning full tokens to React Query / DOM meant any XSS, malicious extension, or shoulder-surfing DevTools session could exfiltrate live Discord credentials from the client.

#### Detailed aspect

Mitigated as part of Critical C1: detail endpoints no longer send raw tokens; UI only shows masked values. Residual risk is limited to masked last-4 (useful for support, not for login).

---

### H2 — Paystack webhook credited without amount / currency checks

#### Vulnerability (high level)

The redirect **verify** path rejected underpayment and currency mismatch. The **webhook** path verified the HMAC signature, then credited the deposit’s pending `creditsAmount` without comparing Paystack’s paid amount/currency. If an attacker could complete (or cause) a `charge.success` for the same reference at a lower amount, the wallet could still receive the full intended credit.

#### Detailed aspect

| Item | Detail |
|------|--------|
| **Where** | `PaystackService.verifyDepositForUser` vs `handleWebhook` → `fulfillDeposit` |
| **Exploit path** | Init large deposit → pay less (or mismatched currency) while producing a valid signed `charge.success` for that `reference` → webhook credits full pending credits |
| **Mitigations already present** | Signature verification; ledger idempotency on `providerReference` |
| **Gap** | Amount/currency parity only on verify path |
| **Confidence** | High on code gap; Medium on real-world underpay depending on Paystack behavior |

#### Fix implemented

- Extracted `assertPaidMatchesDeposit`.
- Both verify and webhook call it before `fulfillDeposit`.
- Mismatches log a warning and skip/fail with 409 semantics (webhook returns a skipped acknowledgment rather than crediting).

---

### H3 — Disabled users could still read bot secrets and `/me` data

#### Vulnerability (high level)

Admin “disable user” stopped bots and blocked some mutations, but `ClerkUser.require` did not check `users.disabled`. A disabled user with a still-valid Clerk session could `GET` bot detail (including tokens, pre-C1) and continue reading wallet/profile APIs.

#### Detailed aspect

| Item | Detail |
|------|--------|
| **Where** | `server/middleware/clerk-user.ts`; `BotService.get` skipped `requireMutable` |
| **Exploit path** | Admin disables account → victim still signed in → `GET /api/v1/me/bots/:id` |
| **Confidence** | High |

#### Fix implemented

- `ClerkUser.require` now returns **403 Account disabled** when `user.disabled` is true.
- All `/api/v1/me/*` controllers that use `require()` inherit the gate (bots, wallet, billing, deposits, logs).

---

# Medium

## High-level: why Medium matters

Medium issues usually need an authenticated user, multi-instance ops misconfiguration, or admin compromise to hurt. Payoff is **credit theft via races**, **secret leakage through config JSON**, **DoS / Discord ban risk**, or **weak audit trails**—serious for a production credits business, but not always one-shot account takeover.

---

### M1 — Public billing exposed full deposit method `config` JSON

#### Vulnerability (high level)

`GET /me/billing` serialized deposit method `config` wholesale. Admins can store arbitrary JSON on methods. If someone later put API keys or secrets in `config`, every logged-in user would receive them.

#### Detailed aspect

| Item | Detail |
|------|--------|
| **Where** | `BillingService.serializeMethod` / `publicBilling` |
| **Seeded config** | `{ channels: ["card", "bank", "ussd"] }` (non-secret today) |
| **Risk type** | Structural foot-gun / future secret leak |

#### Fix implemented

- Public responses whitelist only `channels`.
- Admin list/detail still receives the full `config` object.

---

### M2 — Auto-renew / concurrent renew could double-debit

#### Vulnerability (high level)

Renew debit had no idempotency `reference` and no conditional claim on `expiresAt`. Two workers (or renew + job) selecting the same expired bot could each debit one period for a single extension.

#### Detailed aspect

| Item | Detail |
|------|--------|
| **Where** | `BillingService.tryRenew`, `RenewalService.runOnce` |
| **Exploit / failure mode** | Multi-instance or race → user charged 2× for 1× time |

#### Fix implemented

- Ledger reference: `bot_renew:{botId}:{priorExpiresMs}`
- Skip if `expiresAt` already in the future
- Optimistic `updateMany` claim on prior `expiresAt`
- Idempotent debit short-circuits without a second charge
- Renewal job skips “already renewed / zero charged” log noise

---

### M3 — Admin wallet adjust had weak auditability

#### Vulnerability (high level)

`POST /admin/billing/adjust` was auth-gated but credits/debits lacked a stable ledger reference and did not write an activity log. After a compromised admin session, attribution and forensics were poor.

#### Detailed aspect

#### Fix implemented

- Ledger reference: `admin_adjust:{userId}:{timestamp}:{amount}`
- Meta includes note, source, and client key hint
- `activity_logs` row records the adjust
- API returns `reference` with the balance response

---

### M4 — No rate limits on admin login or bot create/start

#### Vulnerability (high level)

Unlimited admin password guesses and unlimited Discord `client.login` storms (via create/start) risked credential stuffing and Discord/IP reputation damage.

#### Detailed aspect

#### Fix implemented

- In-memory fixed-window limiter (`server/utils/rate-limit.ts`)
- Admin login: **5 attempts / minute / IP**
- User bot create & start: **10 / minute / user**
- Join notifications: **30 / minute / bot** (flood control)

Note: in-memory limits reset on process restart and are per-instance; Redis-backed limits are a future improvement.

---

### M5 — Unbounded join-notification flood

#### Vulnerability (high level)

`guildMemberAdd` fires for joins across guilds the self-bot is in. A join raid could spam Discord/Telegram alerts and create many channels. Filtering by notification `GUILD_ID` would break the product (that ID is the *destination* for alerts, not the monitored guild).

#### Fix implemented

- Rate-limit join notifications per bot (see M4) instead of incorrect guild filtering.

---

### M6 — Multi-instance BotRuntime dual sessions

#### Vulnerability (high level)

Live Discord clients live in process memory. Every Node boot called `BotRuntime.resume()`. Scaling to ≥2 Next/PM2 instances risks dual sessions on the same token (disconnect races / invalidation).

#### Fix implemented

- `RUN_DISCORD_RUNTIME=0` skips resume and blocks `BotRuntime.start` on that instance
- `RUN_RENEWAL_JOB=0` skips the credits renewal interval on secondary replicas
- Documented in `.env.example`

---

# Low

## High-level: why Low matters

Low issues are defense-in-depth, operational hygiene, or residual risk after stronger controls. Alone they rarely equal full compromise; together they reduce attacker convenience and accidental misconfiguration.

---

### L1 — Admin login used non–timing-safe password compare

#### Vulnerability (high level)

Form login used `!==`, which can theoretically leak password information via timing (usually hard over the network). The former Bearer path already used `timingSafeEqual`.

#### Fix implemented

- Login now compares with `crypto.timingSafeEqual` (length mismatch → fail closed).

---

### L2 — Cookie-auth admin API without CSRF token

#### Vulnerability (high level)

Admin mutations rely on cookie auth. `SameSite=lax` already blocks most classic cross-site POSTs. Residual risk remains for some same-site / Lax edge cases.

#### Fix implemented

- On mutating methods, `AdminAuth.guard` checks `Origin` (or `Referer`) against `NEXT_PUBLIC_APP_URL` and returns 403 on mismatch.

---

### L3 — Weak example secrets and exposed compose ports

#### Vulnerability (high level)

`.env.example` encouraged `ADMIN_LOGIN_PASSWORD=admin` and weak Postgres passwords. Compose published Postgres/Redis on all interfaces without Redis auth—dangerous on shared hosts/LANs.

#### Fix implemented

- Example admin password left empty; DB password placeholder strengthened
- Postgres/Redis bound to `127.0.0.1`
- Redis `--requirepass` via `REDIS_PASSWORD` (default `changeme` in compose—override in real deploys)

---

### L4 — Join PII retained in logs (accepted residual)

Join metadata (username, user id, guild) still flows to Winston / `activity_logs` with ~30-day file retention. Token redaction exists for Discord login errors. Full PII minimization / shorter retention was **not** changed in this pass; treat as accepted residual / future work.

---

## Verification checklist

Use after deploy:

| Check | Expected |
|-------|----------|
| `GET` bot detail as user/admin | Masked token only; no raw secret |
| Update bot with blank Discord token | Keeps existing sealed token |
| `Authorization: Bearer <admin password>` on admin API | **401** |
| Admin login via UI | Cookie session works |
| Paystack webhook with underpay vs deposit | No credit / skipped |
| Disabled user hits `/api/v1/me/*` | **403** |
| Parallel renew same bot | Single debit for that expiry window |
| `/me/billing` deposit method config | At most `channels`, no arbitrary secrets |
| Secondary replica with `RUN_DISCORD_RUNTIME=0` | No Discord resume/start |
| Admin login spam | 429 / “Too many attempts” after limit |

---

## Remaining recommendations (not implemented)

1. **Key rotation tool** — decrypt with old `TOKEN_ENCRYPTION_KEY`, re-seal with new key, dual-key open during cutover  
2. **Replace shared admin password** with per-admin identities (Clerk admin role or SSO) + MFA  
3. **Redis-backed rate limits** for multi-instance consistency  
4. **Shorter PII retention** / structured redaction for join logs  
5. **Encrypt DB backups** and restrict who can read production Postgres  
6. **Discord ToS / legal** — self-bots violate Discord Terms; this is a product/legal risk outside classic web vulns

---

## File index (primary changes)

| Area | Files |
|------|--------|
| Token crypto / mask | `server/lib/token-crypto.ts`, `server/utils/admin.ts`, `server/services/bots.ts`, `server/services/bot-runtime.ts` |
| Admin auth | `server/middleware/admin-auth.ts`, `app/admin/login/actions.ts` |
| Disabled users | `server/middleware/clerk-user.ts` |
| Paystack | `server/services/paystack.ts` |
| Billing / renew / wallet | `server/services/billing.ts`, `server/services/renewal.ts`, `server/services/wallet.ts`, `server/controllers/admin-billing.ts` |
| Rate limits | `server/utils/rate-limit.ts`, `server/controllers/me-bots.ts`, `server/lib/discord.ts` |
| Runtime flags | `instrumentation.ts`, `server/services/bot-runtime.ts` |
| Ops / examples | `docker-compose.yml`, `.env.example` |
| UI token handling | `app/dashboard/bots/[id]/page.tsx`, `app/admin/(app)/bots/[id]/page.tsx`, `components/bots/telegram-fields.tsx` |

---

## Conclusion

The highest-impact gaps—**secret vault exposure** and **admin password-as-API-key**—are closed. Money paths now align webhook verification with amount/currency checks and renew idempotency. Disablement is enforced at the auth gate. Remaining work is mostly operational maturity (key rotation, stronger admin identity, distributed rate limits) rather than open Critical holes in the reviewed surfaces.

For questions on rotation procedures or a follow-up penetration-style retest, treat this document as the baseline of what was claimed fixed as of the commits listed above.
