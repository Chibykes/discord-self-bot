# Clerk in this project

This note is the map. It is not a Clerk tutorial. It explains what we use Clerk for, what we keep in our own database, and why those two jobs are split.

## High level

Clerk answers one question: **who is this person?**

Our database answers a different question: **what do they own?**

Those are not the same job.

- Clerk stores the login: email, password, session, “this browser is signed in.”
- Postgres stores the product: a user row, and later bots that point at that row.

A typical Next.js Clerk app can stop at the first job. Pages call `auth()`, protected routes bounce you to sign-in, and that is enough if the only thing you show is “hello, you are signed in.”

This app also has bots. A bot has to belong to someone in **our** database, so we can list “Ada’s bots” without calling Clerk every time. Clerk does not know what a bot is. So we copy a small slice of the person into Postgres and attach bots to that copy.

```text
Browser
  signs in with Clerk
        |
        v
Next.js app (pages + /api)
  middleware protects /dashboard
  auth() reads the session cookie
  writes or finds a row in users
        |
        v
Postgres
  users.id          <-- bots point here
  users.clerk_id    <-- bridge back to Clerk (user_abc)
```

Two ids. Easy to mix up.

| Id | Example | What it is | Use it for |
|---|---|---|---|
| Clerk id | `user_2abc...` | Clerk’s id for the login | Asking Clerk “who is this session?” |
| Local id | a `cuid` on `users.id` | Our row | `bots.user_id`. Activity logs. Everything we own. |

Never put the Clerk id in `bots.user_id`. If we later change auth, or an admin creates a user before they sign up, the bot should still point at our row. `users.clerk_id` is only the bridge.

### What “signed in” actually is

After sign-in, Clerk gives the browser a session cookie. Pages and `/api` are the same app, so `auth()` from `@clerk/nextjs/server` can read that cookie. No separate token hop.

The server still does not trust a request body (“my email is ada@…”). It uses the Clerk user id from the verified session, then asks Clerk for email and name when the local row is missing.

### Why we do not only use a webhook

Clerk can also POST to our server when a user is created, updated, or deleted. That is a webhook. It is the right way to hear about people we are not currently talking to (someone changed their email, someone was deleted in the Dashboard).

It is a bad way to wait before letting the current user do something. Webhooks arrive a little later, and sometimes they fail and retry. If the user lands on the dashboard and immediately needs a local row, we cannot sit there hoping the webhook already arrived.

So there are two writers, and they do the same safe save (upsert: update if the Clerk id exists, otherwise insert):

1. **Right now, for this user.** Dashboard calls `ClerkUsersService.ensureLocalUser`. `GET /api/v1/me` does the same thing for any client that wants HTTP.
2. **Later, for everyone.** Clerk calls `POST /api/v1/webhooks/clerk` when the account changes.

Both can run. They match on `clerk_id`, so they do not create two rows for one person.

### Why not Organizations, and why not a role yet

Clerk Organizations are for teams: “Ada is admin of Acme.” This app is not multi-tenant. It is one console. A team object would only exist so we could hang a role on it. That is the wrong tool.

A role, when we add it, belongs on the user as Clerk **public metadata** (`{ "role": "admin" }`), copied into the session token. The browser can read it. It cannot set it. That part is not built yet. Admin login is still a separate password. Do not treat the two as one system.

### Why delete does not delete

If Clerk says the user was deleted, we set `users.disabled = true`. We do not delete the row.

`bots.user_id` is set to null if the user row disappears (`onDelete: SetNull`). A hard delete would orphan bots. Disabling keeps the owner, and stops us treating the account as active.

---

## Frontend

This is the part that looks like a normal Next.js Clerk app. Files live at the repo root.

### Keys

| Variable | Safe in the browser? | Job |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes. It only identifies the Clerk app. | Lets Clerk’s scripts talk to the right app. |
| `CLERK_SECRET_KEY` | No. Server only. | Lets the Next server verify sessions (`auth()`, middleware). |

`NEXT_PUBLIC_` means Next may ship that value to the browser. The secret key must never appear in a client component, a `console.log` in the browser, or a public env name.

One `.env` (and `.env.local` for Next) holds both keys. There is no second server.

### `ClerkProvider`

`app/layout.tsx` wraps the app in `ClerkProvider`, inside `<body>`. That is what gives every page the session. If the keys are missing, the provider is skipped so the rest of the app can still boot. That is a local-dev convenience, not a production mode.

### Sign-in and sign-up pages

- `app/sign-in/[[...sign-in]]/page.tsx`
- `app/sign-up/[[...sign-up]]/page.tsx`

The `[[...sign-in]]` folder is Clerk’s catch-all route. Clerk renders the form. We only add the page chrome (brand, theme). After success, both pages send the person to `/dashboard`.

We use Clerk’s `<SignIn />` and `<SignUp />` instead of a hand-built email/password form. A custom form means we would handle passwords, codes, and errors ourselves. There is no reason to, for a first version.

### Middleware protects `/dashboard`

`middleware.ts` runs before the page.

If Clerk keys exist, `clerkMiddleware` plus `auth.protect()` means: no session, no `/dashboard`. Clerk redirects to sign-in.

`/admin` is **not** protected by Clerk in this file. It still checks the admin password cookie. That split is intentional until admin login moves to Clerk.

### The one frontend step that is not “normal Next Clerk”

`app/dashboard/page.tsx` does more than read the session.

1. `auth()` proves the person is signed in.
2. It calls `ClerkUsersService.ensureLocalUser` in-process.
3. The result is our user row (`id`, `email`, `botCount`), not just the Clerk profile.

`GET /api/v1/me` is the same sync, as HTTP. If the write fails, the page still renders. Status shows “Unsynced”. Sign-in worked. The database copy did not. Usually `DATABASE_URL` is down, or Clerk keys are missing.

The nav buttons (`SignInButton`, `SignUpButton`, `UserButton`) only change what the header shows. They do not write to Postgres.

---

## Server

This is the part that writes Postgres. Files live under `server/`. Route handlers in `app/api` are thin. Controllers and services are classes.

Same Next process. `auth()` reads the session cookie. There is no second server and no CORS.

### `GET /api/v1/me` — create the row for the person in front of us

Route: `app/api/v1/me/route.ts`  
Auth: `server/middleware/clerk-user.ts` (`ClerkUser`)  
Save logic: `server/services/clerk-users.ts` (`ClerkUsersService.ensureLocalUser`)

What happens:

1. `auth()` reads the Clerk session cookie.
2. If the session is missing, the response is 401. We do not create a user.
3. If the session is valid, we have a Clerk user id.
4. If `users.clerk_id` already matches, we return that row. No extra Clerk call.
5. If not, we ask Clerk for the email and name (`clerkClient().users.getUser`), then insert.

Why ask Clerk for the email instead of trusting the request body? The browser can send any JSON. The session is the only proof. The email has to come from Clerk, behind the secret key.

### `POST /api/v1/webhooks/clerk` — hear about changes we did not request

Route: `app/api/v1/webhooks/clerk/route.ts`  
Handler: `server/controllers/webhooks.ts` (`WebhookController`)

Clerk signs the body. We verify that signature with `CLERK_WEBHOOK_SIGNING_SECRET` (`verifyWebhook` from `@clerk/nextjs/webhooks`). If the signature is wrong, we return 400 and change nothing.

Why verify? Anyone who can reach the URL could otherwise POST “create a user named admin.” The signing secret is not the Clerk secret key. It comes from the webhook endpoint in the Clerk Dashboard (`whsec_...`). Until that value is in `.env`, every webhook fails verification on purpose.

The signature is over the exact bytes Clerk sent. The route handler passes the raw `Request` to `verifyWebhook` and does not parse JSON first.

Events we handle:

| Event | What we do |
|---|---|
| `user.created` | Insert, or attach `clerk_id` to an existing row with the same email. |
| `user.updated` | Update name and email on the row with that `clerk_id`. |
| `user.deleted` | Set `disabled`. Do not delete the row. |
| anything else | Ignore. Still return 200 so Clerk does not retry forever. |

Same email, no Clerk id yet: an admin may have created the person first. We attach the Clerk id to that row instead of inserting a second one. If that email is already tied to a **different** Clerk id, we refuse. Two logins must not collapse into one owner.

### The save is an upsert on purpose

`ClerkUsersService.upsertClerkUser` in `server/services/clerk-users.ts` is the only writer.

Match order:

1. Row with this `clerk_id` — update it.
2. Else row with this email and an empty `clerk_id` — link it.
3. Else insert.

If `/api/v1/me` and the webhook run at the same time, one insert wins and the other finds the row. That is why both paths call the same function.

---

## One signup, in order

1. Person opens `/sign-up` and creates an account. Clerk stores the login. We do not see the password.
2. Clerk sends them to `/dashboard`.
3. Next middleware already required a session to reach that page.
4. The page calls `ClerkUsersService.ensureLocalUser` (same work as `GET /api/v1/me`).
5. The service inserts `users` (`id` = our id, `clerk_id` = Clerk’s id).
6. Sometime after, Clerk may also POST `user.created`. Upsert finds the same `clerk_id` and does not insert again.
7. A bot created for them sets `bots.user_id` to `users.id`.

If step 4 fails and step 6 later succeeds, the row still appears. If step 6 is never configured, step 4 is enough for the person who just signed in. You want both: step 4 so the app works now, step 6 so email changes and deletions still arrive when nobody is on the dashboard.

---

## What is not wired yet

- Admin still signs in with a password. `/admin` does not check a Clerk role.
- `publicMetadata.role` is the planned way to mark an admin. Nothing reads it yet.
- `CLERK_WEBHOOK_SIGNING_SECRET` must be filled in, and a Dashboard webhook must point at `/api/v1/webhooks/clerk` for `user.created`, `user.updated`, and `user.deleted`. Locally: `clerk webhooks listen --forward-to http://localhost:3000/api/v1/webhooks/clerk`. The app is port 3000 now, including Clerk sign-in. Add `http://localhost:3000` in the Clerk Dashboard if that origin is still set to `3001`.
- The dashboard shows bot count from the local row. It does not yet create or list bots for that user.
