# Discord Self Bot

Local tooling that logs in with a **user account token**, watches for guild member joins, and sends notifications to Discord and/or Telegram.

## Disclaimer

**This project violates [Discord’s Terms of Service](https://discord.com/terms).** Automating a normal user account (self-botting / user-token clients) is not allowed. Official Discord bots must use a **bot account** created in the [Discord Developer Portal](https://discord.com/developers/applications).

By using this software you acknowledge that:

- Discord may **disable, lock, or permanently ban** any account used with this tool, without notice.
- You use it **entirely at your own risk**. The authors and contributors provide no warranty and accept **no liability** for bans, data loss, account compromise, or any other damage.
- This repository is for **personal / educational** reference only. Do not use it to spam, harass, scrape, evade bans, or otherwise abuse Discord or other services.
- **Never commit secrets** (tokens, chat IDs, etc.) to git. Keep them in gitignored files such as `secrets.json` or `.env`. If a token was ever pushed or shared, **revoke and regenerate it immediately**.

If you need legitimate automation, build a proper Discord **bot** with the official API and libraries (for example `discord.js` with a bot token).

## Requirements

- Node.js 22+
- [pnpm](https://pnpm.io/) 11+
- Optional: [PM2](https://pm2.keymetrics.io/) for process management

## Setup

```bash
pnpm install
```

Configure accounts in a **local, gitignored** secrets file (for example `secrets.json`). Do not put real tokens in tracked source files.

Example shape:

```json
[
  {
    "ID": 1,
    "OWNER": "your-owner-name",
    "DISCORD_TOKEN": "your-user-token",
    "DISCORD_CHANNEL_ID": "your-channel-id",
    "GUILD_ID": "your-guild-id",
    "TELEGRAM_BOT_TOKEN": null,
    "TELEGRAM_CHAT_ID": null,
    "PREFERRED_NOTIFICATION_METHOD": "discord",
    "EXPIRES_AT": null
  }
]
```

Wire that data into `src/config` (or load from `secrets.json`) before running.

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm start` | Run with `tsx` (dev / direct) |
| `pnpm dev` | Watch mode |
| `pnpm build` | Typecheck / compile to `dist` |
| `pnpm start:build` | Run compiled `dist/index.js` |
| `pnpm start:pm2` | Start via PM2 (`ecosystem.config.cjs`) |

## License

ISC. Provided **as-is**, without warranty of any kind. See disclaimer above.
