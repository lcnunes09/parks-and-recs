# Design: The release agent opens the Release card by itself

## Context

`proposal.md` has the product goal and the owner's decisions. This document is the only technical part: what exists
(read from the repository on 2026-12-20), the options, the chosen design and the build order.

### What exists today

| Piece | Today | Consequence |
| --- | --- | --- |
| Release door and desk | `apps/server/src/release/`: `ReleaseDoor` (inspect, publish), `ReleaseDesk.request()` makes the card, `Releases.request()` also tells every window. Cards are in memory; a restart forgets them. | The new path ends in the same `Releases.request()`. No new publishing code. |
| How a card is asked for | `POST /releases` on the local office, office key (`OFFICE_TOKEN`). Body: `repo`, optional `version`, optional `mustGoFirst`. | A cloud thread cannot reach it. This stays as the local way. |
| Who presses | `parseReleasePress` reads only window messages; no HTTP route can press. The approval ledger is written only by a press. | Unchanged. This is the wall that makes a leaked key harmless. |
| Relay keys | Three plus one: cloud key (write), read key, computer key, join key. The cloud key is added by the environment's network secret and is never in a line or a note. | Cloud threads can already reach the relay with no key handling. |
| A close precedent | `POST /hires` (cloud or computer key) makes a **waiting** introduction; `PUT /hires/:id` (computer key only) answers; `GET /hires?after=N` (read key) lists; five waiting at most; a tiny keyed table read by primary key or sequence only (the Dec 8 rows-read lesson); the office pulls at start-up and when the line says "news", rarely otherwise. | Same shape, same limits style, same trust split. Reuse it rather than invent one. |
| Join requests | Waiting rows expire after a day (`expireJoins`). | Same expiry rule. |
| Who a thread is | Every note carries `sessionId`, `project` and, since `seat-threads-by-role`, `role` (closed list of eight). | The office can compare a request's claim with what that thread really reported. |
| Signed notes | `automatic-updates`: Ed25519 key on the owner's computer signs the cloud reporter note; cloud threads verify with a public key. | The private key never goes to a cloud thread, so it cannot sign requests. See option C. |
| Release setup docs | `docs/release-setup.md` shows the by-hand `curl`. | Becomes the fallback. |

## Goals / Non-goals

- Goal: an agent asks, the card appears, with no command and no device access.
- Goal: pressing Release and the GitHub App stay on the owner's computer.
- Goal: a leaked cloud key can open a card at worst.
- Non-goal: any approval path other than the owner's window press; accepting requests from outside the relay.

## Options for how the request travels

| | A. Relay mailbox, office pulls (**recommended**) | B. Tunnel or open port to the office | C. Signed request from the thread | D. A GitHub issue or comment as the request |
| --- | --- | --- | --- | --- |
| New thing on the owner's computer | None (it already polls outward) | A tunnel program, a public address, a new inbound secret | A signing key inside cloud threads | The office reads GitHub for a trigger |
| Works while the computer is off | Yes, waits and expires | No | Yes, if also queued | Yes |
| Who can ask | Holders of the cloud key | Anyone who finds the address | Holders of the signing key | Anyone who can comment |
| Weakness | Cloud key is shared, so it cannot say *which* thread | Large new attack surface | Moving a private key into the cloud makes it a leakable secret, the thing we avoided | Public text becomes a command channel; prompt-injection route |
| Verdict | Base | Rejected (breaks "no open port, no tunnel") | Rejected (see below) | Rejected |

**Why not signatures (C).** The only party who can sign is the one holding a private key. Putting one in each cloud
environment makes it exactly as leakable as the cloud key, with more setup. Signing from the owner's computer does
not help, because the computer is the one that is off. So authentication is the cloud key (proves "one of my cloud
environments") plus a **plausibility check** in the office (does a thread with this session id, project and role
exist in what was reported). The proposal says plainly that this is a filter, not proof, and relies on the real
guard: only a window press publishes.

An optional later step (not built here): a request-only key (decision 1 alternative), added as one more Worker
secret `RELEASE_KEY`, with the relay accepting only that key on the request routes.

## Decisions

1. **The request, one shape.** Core gets `parseReleaseRequest` (Zod, strict, alongside `parseIntroduction`).
   Fields: `repo` (the existing `REPO_NAME` pattern), `version` (optional, exactly `^v\d{1,4}\.\d{1,4}\.\d{1,4}$`,
   no pre-release suffix in the first build), `sessionId` (the existing session id pattern), `role` (closed list of
   eight), `line` (optional, one line, 140 characters, no markup, through the existing `looksLikeSecret` check; shown
   as "said by the thread"). No `mustGoFirst` (a thread cannot decide what blocks the owner's release; the
   `release-blocker` label already does). Nothing is a prompt or a command. Body cap 1 KB.
2. **Routes on the relay** (all small, none scans a table):
   - `POST /release-requests`: cloud key or computer key. Makes a *waiting* request with an id the relay chooses
     (32 hex). A waiting request for the same repo is replaced (the old row becomes `replaced`). Five waiting in
     total, else 429 "five requests are waiting already". Answers `202` with the id only.
   - `GET /release-requests?after=N`: read key. Lists what changed since sequence N (sequence index, no scan).
   - `PUT /release-requests/<id>`: computer key only. The office's status for the request (decision 5).
   - `GET /release-requests/<id>`: cloud key or read key. Returns only `status`, `reason` and `link`. Nothing a caller
     sent is repeated, as for `/join`.
   Status words, a closed list: `waiting`, `card-open`, `released`, `not-now`, `held`, `dismissed`, `stopped`,
   `expired`, `refused`, `replaced`. The asker's text for each is a fixed sentence (the status table in section 15.4 of the
   Team Area Threads design and the capability scenarios); `held` never carries the reason code, and `waiting` carries the hours left.
   `replaced` is written when a newer request for the same repo takes the place of a waiting one. A `waiting` row older than 24 h reads as `expired` (computed at read time, as `joinStatus`
   does; `expireJoins` style sweep on the write path, not a table scan on reads).
3. **Table.** `release_requests(id PRIMARY KEY, repo, status, json, updated_seq)` plus an index on `updated_seq`.
   One more kind of change number in the same shelf pattern as hires. An `EXPLAIN QUERY PLAN` test proves no
   table scan on read, as in the trim fix. Keeps rows 7 days then drops them with the existing nightly trim.
4. **Waking the office.** The relay's push line already says "news". Add `{ releaseRequests: <seq> }` to the same
   line so an online office learns within seconds. Offline, it reads at start-up. With no line it asks every five
   minutes (hires pattern: `HIRES_POLL_MS` style, same back-off and the same "unavailable, wait 15 minutes" obedience).
5. **The office's puller** (`apps/server/src/relay/relay-release-requests.ts`, a twin of `relay-hires.ts`):
   keeps its own cursor and a small table `release_request_seen(id PRIMARY KEY, outcome, at)` in the office
   database, so a restart never opens the same request twice and never loses a card (the desk is in memory today;
   it re-asks the puller for every `seen` row whose outcome is `card-open` and whose card is gone). Each request
   goes through the same parse as the relay (the relay is not trusted), then the checks below. The puller writes
   the status back with `PUT /release-requests/<id>` (computer key).
6. **The checks, in order, each a small function** (the pattern of `checks.ts`; each returns a plain reason):
   1. Shape and size (parse).
   2. Age: older than 24 h means `expired`; nothing opens.
   3. Known project: `repo` is on Rosa's list (`ROSA_RELEASE_REPOS`). Else `refused`, "this project is not connected".
   4. Known thread: the office has a reported session with the same `sessionId`, the same `project` as the repo's
      project label, in the last 24 h, **and** its reported `role` equals the claimed one and is `release-keeper`, or
      the owner started it (decision 2 of the proposal; the role list is data). Any mismatch means `held`.
   5. Version format (already in parse). Absent means the desk proposes one, as today.
   6. Not-now memory: the same repo and version answered Not now in the last 24 h (table `release_not_now(repo, version, at)`)
      means `not-now`, no card.
   7. One open card per repo: the desk already holds one means `card-open` with the existing card (no second card).
   8. Main green, new changes, new version, notes secret scan: **not repeated here.** `Releases.request()` runs them
      (they are the existing checks) and shows a stopped card with the reason when one fails. A request never
      bypasses or weakens a check; the press runs them again as today.
7. **Held list.** `held` requests are kept in the office table with the claim shown (session, role, project, line,
   time) and a **reason code** (`never-heard`, `role-differs`, `project-differs`) plus what the thread really
   reported (role or project) when only one differs. They are exposed by `GET /releases` as `asked` and sent to
   windows with `releases_changed`. A sweep expires held rows after 24 h (outcome `expired`, a History entry,
   status written back) and keeps at most 20 (oldest dropped with a `dropped` count, status `dismissed` written
   back for each). Held rows and the refused-today count (a day counter in the office database, reset at local
   midnight) are **not** inputs to the Needs you count, lantern, N key or tab counts; a test pins this. The board and
   the Control tower's Releases table read them. Two window presses
   (never HTTP): `open-anyway` (calls `Releases.request()` with `askedBy.recognised = false`, so the card says so) and
   `dismiss` (`dismissed`, status written back). Extend `parseReleasePress` with those two actions; unknown
   actions are still refused.
8. **The card's "asked by".** `ReleaseEntry` gets an optional
   `askedBy: { thread, threadTitle?, teammate?, role, at, askedFor?, waitedMs, recognised, shortId, line? }`.
   `threadTitle` and `teammate` are filled only when `recognised` is true; for a held request opened anyway they are
   left out and the window shows `shortId` (the first six characters of the session id) with no thread link.
   `askedFor` is the version or absent (shown as "any version"); `waitedMs` is the time from the request's own
   `at` to the moment the card opened, and the window shows it only above five minutes. The same fields feed the
   column row's one quiet line. Window copy lives in one place (a words table in `apps/web`), including the banned
   words list ("verified", "trusted", "authenticated", "unauthorised", "suspicious", "blocked", "rejected",
   "attacker"), which a test greps. Previous field list: `{ thread, role, at, recognised, line? }`.
   `POST /releases` locally leaves it out, so the card looks as today. The line is rendered as text, never HTML or
   markdown, and always prefixed "said by the thread".
9. **Sending a request, the agent's side.** The cloud reporter (one bundled file the thread already has) gets one
   more subcommand: `release-request <owner/name> [version] [--line "..."]`. It reads the session id and project from
   its own environment as it does for notes, sends `POST /release-requests` through the network secret, prints one
   plain line (`waiting`, with the id) and exits 0 always (it never blocks a thread). `status <id>` prints the
   status word. Rosa's definition (`team/agents/release-keeper.md`) tells her to ask this way and to relay the
   status to the owner in the thread; she is told not to retry in a loop (the relay refuses it anyway).
   The reporter updates through the existing signed update path, so no new paste.
10. **Nothing else changes.** The press path, the approval ledger, the door's two verbs and the GitHub App key are
    untouched. No new route on the office server accepts anything from the network; the puller only calls out.

## Risks

| Risk | What could happen | What stops it |
| --- | --- | --- |
| Cloud key leaks | An attacker sends requests | Five waiting at most, one per repo, 24 h life; unknown asker is held, not opened; a card still needs the owner's press; cannot reach GitHub. Same key already allows notes and introductions, so the *new* reach is "can open a card". |
| Forged "known thread" | The attacker copies a real session id and role | A known id means a card opens, nothing more. The card names the thread so the owner can see it is unexpected. Residual, accepted: the cloud key is shared. Decision 1's separate request-only key narrows who can try. |
| Request spam / replay | Cards or held entries pile up | Same-repo replacement, global cap, not-now memory, held list capped at 20 (oldest dropped with a count). |
| Prompt injection through `line` | A hostile sentence reaches an agent or a window | It is shown as plain text only, 140 characters, never given to an agent as an instruction, secret-looking values removed. |
| Stale request after main moved | A card opens for old intent | 24 h expiry; the card runs every check at open and again at press; the existing "main moved" state applies. |
| Wrong project | An agent names a repo it should not | Allow-list on Rosa's repo list; else `refused`. |
| Relay down or old build | The request never lands | `release-request` prints the relay's reason; an old relay answers 404, shown as "the relay is not updated yet" (the existing relay health states). |
| Rows-read allowance | The relay limit is hit | Keyed reads only, push line instead of polling, tested with `EXPLAIN QUERY PLAN`. |

## How this follows the clean-code rules

- One job per piece: the relay keeps and expires requests; the puller moves them; the checks decide; the desk makes
  the card; the press approves. Nothing grows a second job.
- Open for extension: the checks are a list of small functions, so a new rule is one new function.
- The relay and the office share the one parser from core, so the shape exists once.
- The puller takes its relay and desk as ports, so tests use fakes (no network, no GitHub, a fixed clock and seed).

## Open questions

- Does a cloud thread know its own `sessionId` the way the reporter does? Task 1.1 confirms with a real cloud
  thread before anything else is built.
- Are Rosa's cloud threads reported as `role: release-keeper` today? Task 1.1 checks; if not, the thread-role rule
  is the dependency (`find-thread-role-reliably`).

## Build notes (2026-12-20, first build pull request)

What the build did differently from the plan above, and why:

- **Who the thread is.** A command a thread runs by hand has no hook payload, so the cloud reporter now writes a tiny
  file (`session.json`: session id, project, reported role, nothing else) each time it sends a note, and the
  commands read it. Unverified: that the session id in the hook payload is the same one the office sees in notes
  (it is the same field), and that a cloud thread has exactly one session. Task 1.1 still has to confirm this with a
  real cloud thread.
- **The role claim.** The command sends the thread's own reported role, or the plain `generalist` when it has none, so
  a thread never claims to be the Release keeper without having reported as one. The office then holds it, which is the
  safe outcome (the owner can open it anyway).
- **"A thread I started myself."** Decision 2 of the proposal also allowed the owner's own threads. The office cannot
  tell who started a thread, so only the Release keeper role is recognised in this build. Everything else is held.
- **Command names.** `release-request` and `status`, as planned, on the bundled reporter (`reporter.mjs`).
- **Not-now memory by version.** A request that names no version cannot be matched to an earlier Not now; the
  existing card checks still apply. A request that names one is matched exactly.
- **Held list in `GET /releases`.** Held requests appear as `asked` (and `askedDropped`) in the releases view, ready for
  the screen. No screen was built here.
- **What was not run for real.** No real relay, no real cloud thread and no real GitHub were used; the tests use a
  pretend relay, a pretend GitHub and the relay's own storage on Node's SQLite.
