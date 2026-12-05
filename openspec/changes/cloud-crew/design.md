# Design

## Context

- The reporter (`packages/hooks`) posts each note to the local office (`127.0.0.1`, `OFFICE_TOKEN`). It is
  installed into `~/.claude/settings.json`, which cloud sessions do not read (hooks reference, checked
  2026-12-04: "Cloud sessions don't read your local `~/.claude/settings.json`"). Project settings committed in a
  repository do reach cloud sessions.
- Cloud sessions have `CLAUDE_CODE_REMOTE=true` and run behind a proxy that allows only the environment's
  allowed hosts. A *network secret* on the environment is added by that proxy to requests for its host, so the
  value is never in the session's environment.
- The office server binds to localhost and must stay that way (CLAUDE.md).

## Goals / Non-Goals

**Goals:** live cloud activity in the office within a few seconds; nothing new listening on the owner's
computer; the same allow-list end to end; works with the relay absent.

**Non-Goals:** a general message bus, storing history beyond 24 hours, multi-user offices.

## Decisions

### 1. Pull, not push

The office server polls `GET /notes?after=<cursor>` on the relay every 5 seconds while it runs (backing off to
30 s after errors, and to 15 s after 10 minutes with no new notes), with `Authorization: Bearer <read key>`. Each accepted note goes through the same
`parseAgentEvent` and `recordActivity` path as a local one, with `runsIn: "cloud"`.

*Why:* the owner's office stays localhost-only; no tunnel or open port. 5 s is live enough for a status board.

*Alternative considered:* WebSockets from the relay. Fewer requests, but a long-lived connection through a
free-plan worker is more moving parts for little gain.

### 2. The relay: one small worker

`apps/relay` is a Cloudflare Worker with one Durable Object (a single ordered mailbox, strongly consistent):

- `POST /notes` (write key): validates with core's `agentEventSchema` (bundled), stamps a server sequence
  number, keeps at most 5,000 notes and none older than 24 h, rate-limits to 20 notes/s.
- `GET /notes?after=N` (read key): returns up to 500 notes after sequence N.
- Keys are Worker secrets; compared in constant time; wrong key → 401 with no detail; any other path → 404.

*Why Cloudflare Workers:* free plan, no server to patch, Durable Objects give ordering without a database.
*Alternatives:* Deno Deploy with KV (eventual consistency complicates the cursor); a small VM (patching and
uptime become the owner's job).

### 3. Reporter targets

`report.ts` picks its target from the environment: when `CLAUDE_CODE_REMOTE=true` and `OFFICE_RELAY_URL` is
set, it posts to the relay with no key (the proxy adds it); otherwise to the local office as today. Timeout
2 s, never blocks the session, failures are dropped silently (hooks must not break work).

Cloud repositories get a committed `.claude/settings.json` that runs the reporter on the same hooks. For this
repository the reporter is already in the tree; for other repositories, task 1.1 decides between a committed
copy and a Claude Code plugin from this repository, whichever carries into cloud sessions.

### 4. The Cloud crew in the room

Cloud main sessions report as agent `cloud:<short session id>`. The office gives each active one a desk in a
"Cloud crew" area (up to 6, oldest leaving first), titled by session name, else project. They leave after 30
minutes quiet. Roster helpers keep their own ids and desks, with `runsIn: "cloud"` shown as a chip.

## Risks / Trade-offs

- **A leaked read key** shows someone your activity facts (no prompts or code). Rotate in one command.
- **A leaked write key** lets someone add fake notes. They pass the same rules, show as cloud work only, and
  rotating the key stops them.
- **Free-plan limits** (task 1.2, checked 2026-12-05 at https://developers.cloudflare.com/workers/platform/pricing/
  and https://developers.cloudflare.com/durable-objects/platform/limits/): Workers Free allows 100,000 requests a
  day (reset at 00:00 UTC, then error 1027) and 10 ms of CPU per request; SQLite-backed Durable Objects allow
  100,000 requests, 13,000 GB-s, 5 million rows read and 100,000 rows written a day, and 5 GB stored. Polling
  every 5 s is at most 17,280 requests a day even if the office runs all day, about a sixth of the limit, which
  leaves room for notes (each note is one request and about two rows written). 3 s would have been about 29k,
  too close to the "under a third" target once notes are added. Polling pauses when the office is closed.
- **Hooks in each repository** is setup work per repository; the guide makes it one command.

## Task 1.1 so far (2026-12-05)

- Network secrets are added by the cloud environment's proxy to requests for their host only, and cannot be
  read inside a session (claude.ai/code environment docs), so the write key never appears in a session.
- Cloud sessions read project settings committed in the repository, not `~/.claude/settings.json`.
- Still to verify with a real cloud session once the relay is deployed: that a committed hook runs and its
  note reaches the relay with the secret added.

## Security

- Same allow-list as local notes, checked at the relay and again at the office.
- Separate write and read keys; the write key lives only as a network secret.
- No prompts, replies, code or file names ever leave Claude Code (the opt-in topic from "For you" stays
  local-only and is never sent to the relay).

## Notes from building it

- **Where the Cloud crew sits.** A patio in front of the office, right of the front door, between the path
  round the building and the hedge. Inside there was no free corner big enough for six desks, and the front
  left lawn hides behind the side panel on a laptop screen. The desks face the street, under a small cloud.
- **They stay at their desks.** Cloud crew members are not part of office life (no breaks, lunch or walks):
  they are working somewhere else, and the patio is how the office shows them. Their desks are furniture, so
  everyone else walks round them.
- **Desks in arrival order.** The page seats present members in the order they arrived. When one goes quiet,
  the ones after it move up a desk. Simple, and rare enough not to matter.
