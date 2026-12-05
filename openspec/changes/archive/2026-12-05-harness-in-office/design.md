# Design

## Context

- **Declared harness (already in the repo):** `team/roster.yaml` has `kind` (`main-session`,
  `claude-code-subagent`, `scheduled-task-group`), `definition` (a file in `team/agents/`) and `sign_off`
  (for example `merge-to-main`, `add-dependency`). Each definition's front matter has `tools:` (for example
  `Read, Grep, Glob, Write, Edit, Bash`) and may have `model:`.
- **Observed harness (from hooks):** `toEvent()` reads only `session_id`, `cwd`, `tool_name` and
  `agent_type`. Events carry `type` (including `approval_requested`, `subagent_started`, `subagent_finished`),
  `source` and optional `tool`. Sessions keep `lastEventAt`.
- Claude Code's hook input also has a common `permission_mode` field. Task 1.1 re-checks this against the
  current hooks reference before any code relies on it; if absent, the card shows "Unknown".
- The office page draws name tags (`Tag` in `OfficeScene.tsx`), desks (`Desk.tsx`), the agent card, the
  Needs you tray and tabs; status rules live in the `STATUS` table.

## Goals / Non-Goals

**Goals:** show declared and observed harness facts side by side, from one table per concept, without sending
anything new that could carry private work.

**Non-Goals:** editing the harness from the office; showing which files an agent reads; CI results; tokens.

## Decisions

### 1. Two new allow-listed event fields

`agentEventSchema` gains:

- `permissionMode?: z.enum(PERMISSION_MODES)` with `PERMISSION_MODES = ["default", "plan", "acceptEdits",
  "auto", "dontAsk", "bypassPermissions"]` (checked in task 1.1 against the hooks reference on 2026-12-04,
  which added `dontAsk`; the mode labelled Manual arrives as `default`). An unknown value is dropped by the reporter,
  not sent.
- `helper?: id`, set only on `subagent_started` and `subagent_finished`, and only when `agent_type` is a roster
  id. The reporter already has `rosterIds`.

*Why not send the model from hooks?* It is not reliably in every hook's input, and the definition's
`model:` is what the owner controls. The card says where each fact comes from.

### 2. Harness facts with the team list

`packages/core/src/team/harness.ts` turns a roster entry plus its definition's front matter into:

```ts
interface Harness {
  runsOn: "computer" | "schedule";      // from kind
  definition?: string;                  // file name only, e.g. "builder.md"
  model?: string;                       // definition front matter, else undefined ("Default")
  tools: readonly string[] | "all";     // front matter `tools`, else "all"
  signOff: readonly string[];           // roster sign_off
}
```

The server reads front matter only (the lines between the first two `---`), only the `tools` and `model`
keys, and only from paths that resolve inside `team/agents/`. The team list on `/live` gains `harness`.
Display states gain `lastHeardAt` (latest `lastEventAt` across the agent's sessions), `permissionMode` (from
its latest note that had one) and `helperOf` (the agent that started it, while the hand-off is open).

### 3. One table per concept on the page (Open/Closed)

- `RUN_BADGES`: runs-on → icon and words ("Runs on your computer", "Runs on a schedule", "Helper of …").
- `TOOL_KINDS`: tool name → kind and icon (`Read`, `Grep`, `Glob` → reading; `Edit`, `Write` → editing;
  `Bash` → command; `WebFetch`, `WebSearch` → web; anything else → other). A new tool is one row.
- `SIGN_OFF_WORDS`: `merge-to-main` → "Merge to main", and so on.
- `LIGHTS`: status group → green, amber or dark, derived from the existing `STATUS` table so it cannot drift.
- "Can't use" chips come from a short list of common tools (`Read`, `Edit`, `Write`, `Bash`, `WebSearch`,
  `WebFetch`) minus the agent's own list.

### 4. Drawing

- The run badge and tool icon are small inline SVGs in the HTML name tag (crisp, accessible, escaped).
- The traffic light and padlock are tiny meshes on the desk. The dotted line is a dashed line mesh between
  two desk positions.
- The Control tower is a table like the Board, reusing its row and avatar components.

### 5. Tests

- Core: harness from roster entries and front matter (with and without `tools` and `model`; a definition path
  outside `team/agents/` is refused); display state `lastHeardAt`, `permissionMode`, `helperOf`.
- Hooks: `permission_mode` and `helper` mapping, unknown values dropped, nothing else read.
- Page: each table, the card section, chips' words, the Control tower rows and "Quiet", Needs you gate words.
- Browser: a gate shows the padlock and the amber light; the design check adds a Control tower screenshot.

## Risks / Trade-offs

- **Declared is not enforced.** The definition's tool list is what Claude Code enforces for subagents; for main
  sessions the tool list is "all" and the real limits are your Claude Code settings, which the office does not
  read. The card says "Set in Claude Code" for those instead of implying a rule.
- **Mode names may change** in Claude Code. The list is one constant, and an unknown mode is dropped, not shown
  wrongly.
- **More on screen.** Badges and icons are small and the light is tiny; reduced motion keeps the icons still.

## How it touches the harness

It reads the harness and changes nothing about it. Two more short, fixed-list facts travel from the hooks; no
gate behaviour changes, and gates still fail closed in Claude Code itself.

## Security

- New event fields are enums or roster ids, validated by the shared schema; anything else is stripped.
- Definition files are read from `team/agents/` only, after resolving the path, and only two front-matter keys
  are used; the body of the file is never read or sent.
- The page shows fixed words for tools and rules, never values from notes as HTML.
- No new endpoint, no new storage, no new library.

## Notes from building it

- **Every note now refreshes "last heard".** Before, a note that changed nothing visible sent nothing to open
  windows. Now it sends that one agent again with its new `lastHeardAt`, so "Last heard" and the Control
  tower's "Quiet" stay true. That is one small message per note, which is fine for a local office.
- **A hand-off that never closes** (the parent session goes quiet without a `subagent_finished`) ends when
  that session's quiet period does, so no dotted line is left hanging.
- **Definitions are read once, at start-up**, by plain file name from `team/agents/` (checked in core and
  again in the server). Editing a definition shows on the next start, like roster changes.
