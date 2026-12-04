# Design

## Context

`packages/core` already validates events (`parseAgentEvent`) and derives states (`deriveAgentStates`, pure).
`packages/updater` restarts a service labelled `com.parks-and-recs.office` (macOS) or `parks-and-recs`
(systemd user unit) and polls `http://127.0.0.1:4317/health`. This change adds `apps/server` that fills
those gaps. See proposal.md for why.

## Goals / Non-Goals

**Goals:** a small, well-tested server with clear boundaries; the event log as the single source of truth;
nothing reachable off-machine.

**Non-Goals:** the reporter hook, the 3D client, approvals, retention, multi-user anything.

## Decisions

### 1. Layers (Single Responsibility, Dependency Inversion)

```
apps/server/src/
  config.ts          reads OFFICE_HOME/OFFICE_PORT, creates the token file (0600) on first start
  event-log/         EventLog interface + SqliteEventLog (append-only, idempotent on eventId)
  bus/               EventBus interface + InProcessEventBus (typed publish/subscribe)
  projection/        OfficeProjection: keeps deriveAgentStates() output, diffs it, publishes changes
  http/              Fastify app: POST /events, GET /health, GET /live (WebSocket); auth hook
  ticker.ts          re-evaluates quiet periods every 15 s with the injected Clock
  main.ts            composition root: wires real adapters, binds 127.0.0.1 only
service/             launchd plist and systemd unit templates + install/uninstall scripts
```

- HTTP handlers know nothing about SQLite; they call `EventLog.append()` and `bus.publish()`. Tests swap
  in an in-memory log and bus.
- *Why an in-process bus behind an interface:* one process is all we need today; if the office ever needs
  a separate worker, only the bus adapter changes.

### 2. Append-only event log in SQLite

- Table `events(seq INTEGER PRIMARY KEY, event_id TEXT UNIQUE, received_at TEXT, body TEXT)`; `INSERT OR
  IGNORE` makes duplicates harmless. On start, all rows are replayed through `deriveAgentStates`.
- Database at `$OFFICE_HOME/data/office.db` (outside version folders, so updates never touch it). WAL mode.
- *Library:* `better-sqlite3` (synchronous, fast, widely used). *Alternative considered:* Node's built-in
  `node:sqlite` (no native build step), but it is still marked experimental on Node 22. We can switch behind
  the `EventLog` interface later.
- Replay cost grows with history; fine for months of local use. Snapshots or retention are a later change.

### 3. HTTP and live updates with Fastify

- `POST /events`: body limit 4 KB; `parseAgentEvent`; 202 on accept (including duplicates), 400 with the
  safe `errors[]` on rejection.
- `GET /health`: `{ "status": "ok" }` after a `SELECT 1` on the log, else 503. No agent data.
- `GET /live` (WebSocket): on connect sends `{type:"snapshot", agents}`; then `{type:"agent", agent}` per change.
- *Why Fastify:* schema-friendly, fast, built-in body limits and hooks for auth. *Alternative:* plain
  `node:http` + `ws`, which needs more hand-written plumbing to test.

### 4. Security

- Listen on `127.0.0.1` only, never `0.0.0.0`; a test asserts the bound address.
- Token: 32 random bytes (base64url) in `$OFFICE_HOME/office.env`, created with mode 0600. Senders pass
  `Authorization: Bearer <token>`. The browser cannot set headers on WebSockets, so `/live` accepts the token
  as the first message within 2 seconds, else closes.
- Compare tokens with `crypto.timingSafeEqual`. Same 401 body for missing and wrong token.
- Reject requests whose `Host` header is not `127.0.0.1:<port>` or `localhost:<port>` (blocks DNS-rebinding
  attacks from web pages).
- Never log request bodies; log only event type, agent id and outcome.

### 5. Background service

- macOS: `~/Library/LaunchAgents/com.parks-and-recs.office.plist` with `RunAtLoad` and `KeepAlive`.
- Linux: `~/.config/systemd/user/parks-and-recs.service` with `Restart=on-failure`.
- `npm run office:install-service` prints the file it will write and asks y/N; `office:uninstall-service`
  removes it.

### 6. Dependencies (owner sign-off)

| Package | Version | Kind |
| --- | --- | --- |
| fastify | 5.12.8 | runtime |
| @fastify/websocket | 11.3.7 | runtime |
| better-sqlite3 | 13.2.0 | runtime (native) |
| @types/better-sqlite3 | 9.6.0 | dev |

## Risks / Trade-offs

- [Native module needs a compiler on install] → better-sqlite3 ships prebuilt binaries for common
  platforms; fall back to `node:sqlite` behind the interface if it fails.
- [Token readable by other programs running as the owner] → acceptable for a single-user machine; the file
  is 0600, and the office never runs agent work.
- [Quiet-period ticker drift] → ticks every 15 s, so an idle change can show up to 15 s late; acceptable.

## Migration Plan

New service; nothing to migrate. Uninstall script removes the login item; data stays until deleted by hand.
