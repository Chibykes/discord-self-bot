# Discord Self Bot

One Next.js app. Pages, Clerk auth, admin console, and the API all live here.

## Disclaimer

**This project violates [Discord’s Terms of Service](https://discord.com/terms).** Automating a normal user account (self-botting / user-token clients) is not allowed. Official Discord bots must use a **bot account** created in the [Discord Developer Portal](https://discord.com/developers/applications).

By using this software you acknowledge that:

- Discord may **disable, lock, or permanently ban** any account used with this tool, without notice.
- You use it **entirely at your own risk**. The authors and contributors provide no warranty and accept **no liability** for bans, data loss, account compromise, or any other damage.
- This repository is for **personal / educational** reference only. Do not use it to spam, harass, scrape, evade bans, or otherwise abuse Discord or other services.
- **Never commit secrets** (tokens, chat IDs, etc.) to git. Keep them in gitignored files such as `secrets.jsonc` or `.env`. If a token was ever pushed or shared, **revoke and regenerate it immediately**.

If you need legitimate automation, build a proper Discord **bot** with the official API and libraries (for example `discord.js` with a bot token).

## Requirements

- Node.js 22+
- [pnpm](https://pnpm.io/) 11+
- Postgres (Docker Compose, or your own)

## Setup

```bash
cp .env.example .env
pnpm install
pnpm db:up
pnpm db:push
pnpm dev
```

App listens on [http://localhost:3000](http://localhost:3000).

Point the Clerk webhook at `http://localhost:3000/api/v1/webhooks/clerk` for `user.created`, `user.updated`, and `user.deleted`. Locally: `clerk webhooks listen --forward-to http://localhost:3000/api/v1/webhooks/clerk`.

Account configs for the Discord clients live in gitignored `secrets.jsonc`. The web process does not start those clients. `Discord` and `Telegram` under `server/lib` are the classes that own that work.

## Layout

| Path | Job |
|---|---|
| `app/` | Pages and route handlers (`/api/v1/*`) |
| `components/` | UI |
| `lib/` | Client-safe helpers (theme, admin session cookie) |
| `server/controllers` | HTTP adapters. Classes. |
| `server/services` | Database and Clerk sync. Classes. |
| `server/utils` | Parsing, serializers, logger, HTTP responses. Classes. |
| `prisma/` | Schema |

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Next dev server on port 3000 |
| `pnpm build` | Generate Prisma client and build |
| `pnpm start` | Production server |
| `pnpm db:push` | Push schema to Postgres |
| `pnpm start:pm2` | Build and start via PM2 |

## License

ISC. Provided **as-is**, without warranty of any kind. See disclaimer above.
