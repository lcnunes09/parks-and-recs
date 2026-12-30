# Design: Hire cards and local agent introduction

## Context

Most of the server-side hiring pipeline from `new-agents-join-office` already lives on `main`. What this
change builds is the missing local introduction path, the owner-only live window wiring, the reusable CLI and
snippet, and (after UX design approval) the browser UI.

### What exists on `main` (verified 2026-12-30)

| Layer | File | Current state | Gap closed by this change |
| --- | --- | --- | --- |
| Core schemas & helpers | `packages/core/src/hires/` | `parseIntroduction`, `parseHireRecord`, `parseHireAction`, `admit`, `freeName`, `lookFor`, `deskFor`, `hiredRosterAgents`, `StrangerHold` | Reuse as-is; add shared `MAX_HIRED = 12` and `MAX_WAITING = 5` constants if not exported |
| Server store & rules | `apps/server/src/hires/hire-desk.ts`, `sqlite-hire-book.ts`, `hire-action.ts` | `HireDesk` handles `takeFromRelay`, `hire`, `decline`, `letGo`, `rename`, `changeLook`, `setFunBudget`, `hireStranger`, `ignoreStranger`, and emits `team_changed` / `hires_changed`. `count()` exists but is unused. | Add `introduce(intro)` for local introductions; enforce `MAX_HIRED` (12) and `MAX_WAITING` (5); publish new local pending introductions to relay when connected |
| Local HTTP routes | `apps/server/src/http/office-app.ts` | Has `GET /hires` and `POST /hires/:id` (both behind `withKey` / `OFFICE_TOKEN`). **No `POST /hires` route yet.** | Add `POST /hires` (behind `withKey`) calling `parseIntroduction` -> `hires.introduce(...)`. Keep owner actions on the authenticated live window socket (no agent-accessible approve route) |
| Live WebSocket | `apps/server/src/http/live-window.ts` | Forwards `team_changed` as `{ type: "team", team }`. Does **not** forward `hires_changed`, send initial `hires` snapshot, or accept `hire_action` messages from windows. | Send initial `hires` snapshot on connect; forward `hires_changed` as `{ type: "hires", ... }`; handle owner `hire_action` messages from authenticated browser windows via `applyHireAction` |
| Relay | `apps/relay/src/relay.ts`, `apps/relay/src/mailbox.ts` | `POST /hires` (cloud or computer key), `PUT /hires/:id` (computer key only), `GET /hires?after=N` (read key). `mailbox.introduce()` has a per-minute speed limit only (no 5-waiting cap yet). | Optionally align `mailbox.introduce()` with `MAX_WAITING = 5` (same constant from core); relay `PUT /hires/:id` contract stays unchanged |
| Relay sync | `apps/server/src/relay/relay-hires.ts` | `HireSync`, `fetchHiresFromRelay`, `sendHireToRelay` | Reuse as-is; call `publish(record, true)` when a local introduction is accepted so other PCs see it |
| Browser client | `apps/web/src/` | No Hire card, no New desk mark UI, no Let go button yet. `hiredRosterAgents` already sets `newHire: true` until first note. | Build after UX designer completes prototype & sign-off |

## Goals / Non-Goals

- **Goal:** A project on the same computer (for example, an Antigravity project like `sonctka-plays`) can
  introduce an agent to `http://127.0.0.1:4317/hires` using only `OFFICE_TOKEN` from `office.env`, with zero
  dependency on relay URL or computer key.
- **Goal:** Both local and relay introductions feed the exact same `HireDesk` queue, limits, and `HireSync`
  broadcast path.
- **Goal:** Only the owner pressing buttons inside an office window can run `hire`, `decline`, `rename`,
  `let-go`, `look`, `fun-budget`, `hire-stranger`, or `ignore-stranger`.
- **Goal:** One reusable CLI (`npm run office:introduce-agent`) and one pasteable instruction block let any
  project introduce a proposed agent without editing `team/roster.yaml`.
- **Goal:** Every browser window watching the office sees identical waiting requests, hires, renames, and
  retirements in real time.
- **Non-goal:** Changing the relay protocol for cloud/remote PCs, creating a specific new agent, or modifying
  thread role seating (`HIRED_KIND` stays excluded from work roles).

## Architectural Decisions

### 1. Local introduction route reuses `parseIntroduction` and `HireDesk`

- Add `POST /hires` in `apps/server/src/http/office-app.ts` behind `withKey` (Bearer `OFFICE_TOKEN`).
- Body size capped at `MAX_INTRODUCTION_BYTES` (2 KB) matching the relay route.
- Parse with existing `parseIntroduction(request.body)`. On failure return `400` with `{ errors: [...] }`
  containing only fixed reason strings (never echoed input).
- Call `hires.introduce(parsed.introduction)` on `HireDesk` (added to `HiresPort`):
  - If `agentId` is in `fileAgents()` -> return `"already-known"` (`409`).
  - If existing record is `hired` or `retired` -> return `"already-known"` (`409`).
  - If existing record is `pending` -> replace the waiting request (re-using `freeName` against `namesExcept`)
    without taking another waiting slot -> return `"taken"` (`202`).
  - If `count("pending") >= MAX_WAITING` (5) -> return `"too-many-waiting"` (`429` or `409` with plain
    fixed message) without evicting existing requests.
  - Otherwise save as `status: "pending"` with `funBudget: false`, call `publish?.(record, true)` so a
    connected relay receives the introduction for other PCs, and publish `{ kind: "hires_changed" }` on the
    event bus.
- On `hire(agentId)`, enforce `count("hired") >= MAX_HIRED` (12) and return `"limit-reached"` so the UI
  disables Hire with `"12 of 12 hired. Let one go first"`.
- In `apps/relay/src/mailbox.ts`, enforce the same `MAX_WAITING = 5` check in `introduce()` using the shared
  constant from `@parks-and-recs/core` so relay and local paths behave identically.

### 2. Why owner decisions stay on the live window socket

- **Trade-off considered:**
  - *Option A: Keep `POST /hires/:id` behind `OFFICE_TOKEN`.* Problem: any local project or Antigravity script
    holding `OFFICE_TOKEN` to call `POST /hires` would also hold the key to call `POST /hires/:id` with
    `{ action: "hire" }` — allowing an agent to approve itself!
  - *Option B (chosen): Owner actions go through the authenticated live window WebSocket (same pattern as
    `questions` in `office-app.ts`), and `POST /hires/:id` is removed or locked to owner-window origin only.*
    Specifically: browser windows already hold a live authenticated session (`live-window.ts`). Adding a
    strict `hire_action` client message (validated with `parseHireAction`) and removing/restricting
    `POST /hires/:id` guarantees a local CLI or agent script with `OFFICE_TOKEN` can only **introduce**
    (`POST /hires`) and **read** (`GET /hires`), never approve, decline, rename, or let go.
  - Note: Check existing tests in `apps/server/src/http/hires.test.ts` before removing `POST /hires/:id` —
    either migrate them to the live-window action message or gate `POST /hires/:id` behind a separate
    owner-only session check (decided during Builder task, keeping the security invariant: *a local
    introduction caller cannot self-approve*).

### 3. Live window sync contract (`apps/server/src/http/live-window.ts`)

- On window connect (initial snapshot), include `hires: deps.hires.view()` (waiting, hired, strangers,
  stillReporting).
- Subscribe to `bus`: when `message.kind === "hires_changed"`, send `{ type: "hires", hires: deps.hires.view() }`.
- When `team_changed` fires, `live-window.ts` already sends `{ type: "team", team: deps.team }`. Since
  `HireDesk.change()` rebuilds the team on `hire`, `letGo`, `rename`, and `changeLook`, every window gets both
  the updated `team` list (including `newHire: true` on unreported hires) and the updated `hires` view.
- Client -> server message: `{ type: "hire_action", agentId: string, action: HireAction }`, validated with
  `AGENT_ID.test(agentId)` and `parseHireAction(msg.action)`. Server replies with `{ type: "hire_action_result", agentId, outcome }`
  (`"ok" | "not-found" | "name-taken" | "limit-reached"`).
- Multi-PC sync: `HireDesk.change()` already invokes `publish(record, false)` -> `sendHireToRelay` ->
  `PUT /hires/:id` (with `computerKey`), and other offices pull via `HireSync` on `hires_changed` push. No
  new relay message format is needed.

### 4. Reusable local CLI (`office:introduce-agent`) and snippet

- Add `apps/server/src/hires/introduce-cli.ts` wired in root `package.json` as:
  `"office:introduce-agent": "node apps/server/src/hires/introduce-cli.ts"`
- Follows the same `loadConfig(process.env, homedir())` + `office.env` reading pattern as `open-cli.ts` —
  reads only `OFFICE_TOKEN` and local server address (default `http://127.0.0.1:4317`, configurable via
  existing `OFFICE_HOST` / `OFFICE_PORT`). Never reads relay URL or computer key.
- Accepts CLI flags (`--id`, `--name`, `--title`, `--role`, `--runs-on`, `--model`, `--project`, `--area`,
  `--schedule-words`, `--sign-off`) or `--json <file|->` for scripted callers.
- Validates locally with `parseIntroduction` before sending `POST /hires`, prints a concise plain-language
  confirmation (or fixed error reasons with exit code 1). Never prints `OFFICE_TOKEN`.
- Add a short, pasteable instruction block in `docs/introduce-an-agent.md` showing both:
  1. The `npm run office:introduce-agent` command (local projects, including Antigravity projects).
  2. The existing relay `POST /hires` step (cloud and remote projects).
  Both remind the creator that the owner approves every hire inside the office.

### 5. UI scope (designed by UX designer before building)

The Builder implements the web client **only after** the UX designer delivers and the owner approves the
prototype for:
- Orange waiting rows in Needs you ("New teammates" group) with a single **"Review and hire"** button.
- The **Hire card** modal/panel: creator's-words labels, proposed name/title/role/runsOn/model/project/signOff,
  inline rename input (with name-taken error), model-approval wording on Hire when `tierOf(model) === "needs-ok"`,
  disabled Hire button when 12 of 12 hired, and Decline button.
- The **New** mark on a newly hired teammate's desk/portrait (`newHire: true` in `SeatedMember` / agent state)
  and `"New, has not reported yet"` text on its card, cleared automatically when the first real note arrives.
- The **Let go** button on hired teammates' cards (`kind === HIRED_KIND`), with one confirmation dialog noting
  that the real task keeps running until paused or deleted where it was created.

### How this follows SOLID

- **Single Responsibility:** `parseIntroduction` validates untrusted input, `HireDesk` owns queue/limit/team
  rules, `office-app.ts` handles local HTTP ingress, `live-window.ts` handles authenticated owner actions and
  broadcast, `introduce-cli.ts` handles local CLI invocation, and web components only render state and send
  `hire_action` messages.
- **Open/Closed:** Local and relay introductions share `parseIntroduction`, `admit` semantics, and
  `MAX_WAITING` / `MAX_HIRED` constants without duplicating validation or creating a second queue.
- **Interface Segregation / Dependency Inversion:** `office-app.ts` depends on the narrow `HiresPort` (adding
  only `introduce`), and `introduce-cli.ts` depends on an injectable `fetch` and config reader for fast unit
  tests.

## Security

- **Fail-closed auth:** `POST /hires` requires `Bearer OFFICE_TOKEN`; missing or wrong token returns `401`
  before reading the body. The CLI never logs `OFFICE_TOKEN`.
- **No self-approval:** An introduction caller (cloud key on relay, or `OFFICE_TOKEN` on localhost) can only
  create a `pending` request. Owner decisions (`hire`, `decline`, `rename`, `let-go`, `look`, `fun-budget`,
  `hire-stranger`, `ignore-stranger`) require the owner's live office window session.
- **Untrusted input:** All local introductions pass through `parseIntroduction` (2 KB cap, one-line, no
  markup, no control characters, `looksLikeSecret`, fixed `KNOWN_SIGN_OFF` allow-list, unknown fields stripped).
- **Local-only:** `office:introduce-agent` connects strictly to the configured localhost address (default
  `127.0.0.1:4317`) and never sends prompts, code, file contents, or secrets.
- **Flood protection:** `MAX_WAITING = 5` prevents unbounded pending cards; `MAX_HIRED = 12` keeps the floor
  bounded.

## Risks & Open Questions

- **Existing `apps/server/src/http/hires.test.ts`:** Currently tests `POST /hires/:id` with `OFFICE_TOKEN`.
  Builder should migrate owner-action tests to the live-window action path (or add a dedicated owner-window
  gate) so the no-self-approval invariant is genuinely enforced, not just documented.
- **Relay `MAX_WAITING` mismatch:** Today `apps/relay/src/mailbox.ts` only has a per-minute limit. Aligning
  it with `MAX_WAITING = 5` ensures relay and local paths match completely.
- **UX dependency:** Web UI tasks stay blocked until the UX designer's prototype is approved by the owner.

## Migration

No database schema change or data migration is required. Existing `hires` SQLite rows and seat assignments
continue to load cleanly.
