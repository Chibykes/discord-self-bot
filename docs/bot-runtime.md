# Bot runtime

The admin Start button used to flip a database flag and stop there. The Discord client never logged in, so the process had no live socket.

Three pieces split that job:

- `server/lib/discord.ts` owns one Discord connection.
- `server/services/bot-runtime.ts` owns the live set of those connections.
- `instrumentation.ts` brings them back after a process restart.

## BotRuntime

`server/services/bot-runtime.ts` is the process-local registry. A Next.js route handler ends when the response is sent. A Discord websocket cannot. The clients live on `globalThis`, not inside the request.

Two maps:

- `clients` maps a bot id to a live `Discord` instance.
- `starts` maps a bot id to the in-flight login promise.

`globalThis` matters because Next hot-reloads modules in development. A plain module-level `Map` would reset and orphan the old sockets. Storing the maps on `globalThis` keeps the same sockets across reloads.

### `start(bot)`

`start` does not log in by itself. If a login for that id is already running, it returns that same promise, so a double-click cannot open two sessions. Otherwise it calls `connect` and clears the promise in `finally`.

### `connect`

`connect` is the real start:

1. Refuse a blank token.
2. If that id is already connected, return.
3. If a dead client is still in the map, destroy it first.
4. Map the database row into the `Config` shape the Discord class already expected: token, channel, guild, Telegram, notify method, expiry.
5. Pass two hooks. `onActivity` writes `activity_logs`. `onDisconnect` handles a dead session.
6. Call `initialize()`, which logs in.
7. Read the Discord user and write `discordUserId`, `discordUsername`, and `discordDisplayName`. Then store the client.
8. If login fails, or identity is missing, destroy the client, strip the token from the error, and throw. The row is not marked running.

`AdminService.setBotStatus` only writes `status = running` after `start` resolves. A failed login stays `stopped` and an error activity row is written.

### `stop(id)`

Wait for a login still in flight, remove the client from the map, then call `destroy()`. If nothing is connected, return. Stop can still mark the row stopped after a restart, when the socket is already gone.

### `markDropped`

Runs when Discord fires `invalidated`. Remove the client, set the row to `stopped`, and write an error activity log. It only does that if the row is still `running`, so a manual stop and a session drop do not fight.

### `writeActivity`

Database side of the Discord log hook. A failed insert is logged to Winston and swallowed. A log write must not take the bot down.

### `resume`

Load every bot with `status = running` and `isActive = true`. Skip ids already connected. Start the rest. A failed resume flips that row to `stopped` and writes an error, so the admin list does not claim a bot is up when login failed.

## Discord lib

`server/lib/discord.ts` still owns one `@trickstarcandina/discordjs-selfbot` (discord.js v14) client. It does not know about Prisma. The runtime owns persistence. The class gained the pieces needed to be started and stopped from a long-lived server process.

### `destroy()`

This did not exist. Stop had no way to close the socket. It now sets a `stopping` flag so a second destroy is a no-op, drops listeners, then calls `client.destroy()`. A login failure also destroys, so a half-open socket is not left behind.

### Connection state

`connected` and `isConnected` let the runtime tell a live client from a leftover object. `initialize` returns immediately if that instance is already logged in.

### `identity()`

Reads the logged-in user after login: id, username, and global name or display name. The runtime refuses to keep the bot if that object is missing.

### `invalidated`

This is the session-dead event. The class marks itself disconnected and calls `onDisconnect`. The runtime then updates the row. A websocket blip is not treated as a drop, because Discord reconnects that itself. An invalidated session does not come back.

### `record()`

Replaced the bare Winston calls at the critical steps: handler registration, login, ready, channel create or reuse, member join, expiry skip, notification sent or failed, client error, and destroy. Each call still writes the file log, then calls `onActivity`. Metadata is flattened into the message. The token is stripped before that string leaves the class. The activity insert is not awaited. A database error on the log does not fail login or the member-join handler.

## Per-bot actions

Handlers are not always-on. `BotRuntime.toConfig` loads `BotAction` rows and sets `ENABLED_ACTIONS` plus `FRIEND_WELCOME_MESSAGE` when friend welcome is enabled. `Discord.initialize` registers `guildMemberAdd` only if `join_notification` is enabled, and relationship listeners only if `friend_welcome` is enabled with a message. Join notify still uses Bot columns (guild/channel/telegram/template) dual-written from the join action. Creating a bot seeds `join_notification` enabled but does **not** auto-start — owner must Start.

Expiry still skips the join notice and sends the expired message. Those steps land in `activity_logs` with that bot id.

## `instrumentation.ts`

Next has no `main` that runs once when the server boots. `instrumentation.ts` is that hook.

```ts
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const { BotRuntime } = await import("@/server/services/bot-runtime");
  await BotRuntime.resume();
}
```

`register` runs when the Node server starts. Two guards:

- Skip the Edge runtime. The Discord client is a Node websocket. It cannot live there.
- Skip `phase-production-build`. A production build must not log bots in while pages are being compiled.

The import is dynamic so the Discord client and Prisma are not pulled into the Edge or build graph. `resume` then reconnects every bot the database still marks as running.

That is the restart path. Start and stop from the admin UI go through `AdminService.setBotStatus`, which calls `BotRuntime.start` or `BotRuntime.stop`. A process restart has no request, so instrumentation is the only place that can call `resume`.

The socket lives in this Node process. `pnpm dev` or `pnpm start` has to stay up. A serverless request will not keep the connection.
