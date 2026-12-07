# Design: Muse gets a desk (when it works in your browser)

## Context

See proposal.md (Why). The pattern is add-codex-agent: a new event source, a roster kind in
`packages/core/src/team/outside-tools.ts`, a badge from `harness-words.ts`, and no team model rule for outside
kinds. Codex had hooks on the owner's computer; Muse does not, so the sender is an office-owned browser
extension instead of a hook command.

### Research (checked 2026-12-07; all secondhand, Meta's own help pages were not fetched)

| Surface | What exists | Can it reach a localhost-only office? |
| --- | --- | --- |
| Muse app (iOS, Android, muse.ai, WhatsApp) | Runs tasks on "Muse Secure VM", a Meta cloud computer with its own browser. No public API, webhooks, hooks or task export ("There is no public API for driving your Muse", parallel.ai). | No. Nothing runs on her computer. |
| Muse extension (Chrome Web Store, side panel, launched Nov 2026) | Side panel chat about the open page; runs tasks "in its own tab group" in her signed-in browser. Meta lists Chrome 137+; Edge not confirmed by Meta, but she runs it there. No documented messaging, `externally_connectable` or events. | Not by itself. An extension cannot see another extension's side panel. It *can* see tabs and tab groups. |
| Muse custom connectors | Muse builds an MCP client on its VM (streamable HTTP) and saves it as a skill. No review by Meta for custom ones. | Only a public URL; the VM is in Meta's cloud. Same blocker as ChatGPT developer mode. |
| Muse Code (terminal agent, beta since 2026-08-05) | Hooks in `~/.config/muse/settings.json` (`schema_version: 1`): `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PermissionRequest`, `PostToolUse`, `SubagentStart/Stop`, `Stop`, `SessionEnd`; stdin has `session_id`, `cwd`, `hook_event_name`, `tool_name`, `model`. | Yes, Codex-style. Out of scope: she doesn't use it. |

Sources: about.fb.com/news/2026/09/introducing-muse, builtin.com/articles/meta-muse,
freakyjolly.com/meta-muse-chrome-extension-guide, builtwithmuse.com/blog/muse-chrome-extension,
androidheadlines.com/2026/11/meta-muse-ai-chrome-extension.html, parallel.ai/articles/meta-muse-custom-integrations,
codersera.com/blog/muse-code-complete-guide-2026, agenticcontrolplane.com/blog/muse-code-hooks-reference,
github.com/Dicklesworthstone/destructive_command_guard/issues/572.

## Goals / Non-Goals

- Goal: a truthful, coarse signal (open / working / quiet) for Muse in Edge, at 0 tokens, with least privilege.
- Non-goal: knowing what Muse does, which site it visits, approvals, model, or anything on the phone.

## Decisions

1. **An office-owned MV3 extension, `apps/muse-helper`.** Plain TypeScript built with the repo's existing
   toolchain (no new dependency). Loaded unpacked in Edge (`edge://extensions`, developer mode). A stable `key`
   in `manifest.json` pins the extension id so the server can check it.
   *Alternatives rejected:* reading Muse's DOM with a content script on muse.ai (sees her chats: privacy, and
   breaks whenever Meta changes the page); a public connector on the relay (opens a write path from Meta's cloud,
   and Muse only calls it when it remembers); a manual "Muse is on it" button (honest but no automation; can be
   added later if the helper proves too coarse).
2. **Least privilege.** `permissions: ["tabs"]` is **not** requested. Without it, `chrome.tabs` returns tab ids,
   group ids and status but no `url`/`title`, except for hosts in `host_permissions`. Requested:
   `host_permissions: ["https://muse.ai/*", "https://*.muse.ai/*", "http://localhost:4317/*", "http://127.0.0.1:4317/*"]`
   (port from the office config, written into the manifest by the connect command), `permissions: ["tabGroups", "alarms", "storage"]`.
   No content scripts, no `webRequest`, no `scripting`, no `cookies`.
3. **Signals, as a pure state machine** (`muse-signals.ts`, unit-tested with fake tab snapshots; SRP: the
   browser adapter only collects snapshots, the machine decides):
   - Mira's own session (`session_id = "muse-open"`): `session_started` when a muse.ai tab is the active tab of
     the focused window (`url` visible only because of host permission); `session_finished` when it closes or has
     not been in front for 10 minutes.
   - One session per Muse task: each Muse task tab group gets `session_id = crypto.randomUUID()` (kept in
     `chrome.storage.session`, never Chrome's group id or title). `session_started` + `tool_started`
     (`tool_name: "browser"`) when the group appears or a tab in it starts loading; `tool_finished` when loading
     ends; `session_finished` when the group closes or empties. How a group is recognised as Muse's: **Unverified:** the group's exact title. Task 2.1 checks it on her Edge; if Muse
     names groups per task, we match on "the group a muse.ai tab opened" (tab `openerTabId`), which needs no title.
   - Time-based checks run on `chrome.alarms` every minute, since MV3 workers sleep.
   Side-panel-only chats with no Muse tab are invisible; the proposal says so.
4. **New source `muse_browser` in `EVENT_SOURCES`.** The core schema additionally refuses, for this source, any
   type other than `session_started`, `tool_started`, `tool_finished`, `session_finished`, and any `project`,
   `topic`, `model`, `permission_mode` or `helper` field (fail closed). Agent id comes from the roster kind
   `muse-browser`; the helper never names an agent.
5. **A separate Muse key.** `OfficeConfig.museTokenPath = $OFFICE_HOME/muse.env`, made by `ensureToken` like
   `dashboard.env`. New route `POST /events/muse` with `keyCheck(deps.museToken)`; it forces
   `source = "muse_browser"` and the Muse agent before the normal `acceptEvent` path (no copy of validation: DRY).
   The office key is not accepted there, and the Muse key is accepted nowhere else (reuses the dashboard's
   "one key check, two keys" pattern). An unset Muse key refuses everything. `Origin` must equal
   `chrome-extension://<pinned id>`; no CORS headers are sent.
6. **Connect / disconnect.** `npm run office:connect-muse` creates the key if needed, writes the port into the
   helper's manifest, prints the key, the folder to load, and the Edge steps. `office:disconnect-muse` deletes
   `muse.env` and makes a new one on next connect, so a leaked key dies at once. The helper keeps the key in
   `chrome.storage.local` (not `sync`, so it never leaves the computer).
7. **One teammate per task.** Extra Muse teammates reuse the extra-teammate pool and the 30-minute release
   from `connect-codex-windows-app` / `one-teammate-per-thread` (whichever merges first builds the pool; this
   change adds a `muse-browser` row to it, Open/Closed). The pool keys on `(source, session_id)`; Mira takes the
   oldest live Muse task session, and the `muse-open` session only seats her (state "Muse is open", not working)
   when no task is live. If neither of those changes has merged when this is built, the pool is built here with
   the same rule and they reuse it.
8. **Free, not away.** No live Muse session → Mira follows normal office life (0 tokens), with the card line
   "The office only sees Muse working in Edge". Extra Muse teammates leave instead.
9. **Roster and UI.** `id: muse`, `kind: muse-browser`, `name: Mira`, `title: Muse`, `tool: meta-muse`.
   `OUTSIDE_TOOLS` gets `["muse-browser", "Meta Muse"]` (one row, Open/Closed). Card: "Runs in: Meta Muse (Edge)",
   "Model: not shared by Muse". Neutral text chip, not Meta's logo.
10. **Speed.** The helper posts with a 500 ms `AbortController` timeout and drops failures silently.

## Security

- The office still binds to 127.0.0.1; Edge on Windows reaches WSL through WSL's localhost forwarding, exactly
  as she already opens the office page.
- The Muse key can only add coarse Muse notes. Worst case if stolen by something on her computer: Mira looks busy.
- The helper reads no page content and no other tab's address; reviewed by checking the manifest has no
  `tabs`, `scripting`, `webRequest` or content scripts (a test asserts this).
- Unpacked extensions don't auto-update, so a change to the helper needs her to reload it: no silent code updates.

## Risks / Trade-offs

- [Muse changes its domain or tab-group behaviour] → the signal machine has one table of Muse hosts and one group
  matcher; fixture tests fail loudly; worst case Mira stays free.
- [Edge isn't officially supported by Muse] → the helper doesn't depend on the Muse extension at all, only on
  muse.ai tabs, so it works whether the Muse extension does or not.
- [Coarse signal disappoints] → the proposal sets expectations; a manual "Muse is on it" button is a cheap follow-up.
- [Developer-mode notice in Edge] → named as a sign-off point; publishing to the Edge store is a later choice.

## Migration Plan

Two-way door: remove the helper from Edge and run `office:disconnect-muse`; reverting the PRs removes the source,
route and roster entry. Stored `muse_browser` notes stay readable as history.

## Evidence from her Edge (2026-12-07 07:37 UTC)

Her screenshot of Muse working in Edge: the Muse **side panel** with "Muse can use this browser" (green dot) at the
top, the status pill "Rebuilding shorts" under Muse's avatar, the chat, and above the message box the current tab
with a "Let Muse control this tab" link (not clicked).

What our helper can see in that state, without reading page content or the side panel:

| Signal in the screenshot | Visible to another extension? | Why |
| --- | --- | --- |
| Status pill "Rebuilding shorts", the chat | No | Inside Muse's own side panel page; Chromium gives no extension access to another extension's pages or panels. |
| "Muse can use this browser" | No | Also drawn inside the side panel; it is not a browser bar we can query. |
| Muse's side panel being open | No | `chrome.sidePanel` only reports an extension's own panel. |
| "Let Muse control this tab" (not clicked) | No | Nothing has happened to the tab yet. |
| The task itself ("Rebuilding shorts") | No | It runs on Meta's computers; no tab in her Edge changes. |

So **this exact situation does not show Mira as working**; she stays free, as the spec's "Muse working on its own
on Meta's computers" row says. It is the side-panel case the proposal already lists as unseen.

Rejected: the `debugger` permission (`chrome.debugger.getTargets()` shows when a tab has a debugger attached).
Edge words it as "read and change all your data on all websites": far too much power for a presence signal.

## Open Questions

- What changes in Edge when she clicks **"Let Muse control this tab"** (a tab group and its title, a mark on the
  tab, a new tab, a bar at the top of the window). Task 2.1 checks this on her Edge; if nothing visible to a
  normal extension changes, the "working in your browser" row of the proposal cannot be built and Muse shows
  only as "Muse is open" for muse.ai tabs (spec change needed before building that row).
