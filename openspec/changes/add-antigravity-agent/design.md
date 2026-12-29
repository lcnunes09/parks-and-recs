# Design: Antigravity joins the shared team

## Research: Antigravity hooks and plugins

Antigravity discovers customizations from `~/.gemini/config/` (on Windows, `%USERPROFILE%\.gemini\config\`)
and supports shareable plugin bundles under `plugins/<name>/` (checked against Antigravity's built-in
customization and plugin docs):

| Surface | Path / format | Notes |
| --- | --- | --- |
| Plugin root | `~/.gemini/config/plugins/parks-and-recs/` (Windows: `%USERPROFILE%\.gemini\config\plugins\parks-and-recs\`) | Discovered automatically; user enable/disable preference lives in `~/.gemini/config/config.json`, which the office never edits. |
| Manifest | `plugin.json` | Contains `name`, `displayName`, `version`, and `description`. No unknown top-level fields. |
| Lifecycle hooks | `hooks.json` at plugin root | Top-level named block (e.g. `"parks-and-recs-reporter"`). Events: `SessionStart`, `PreInvocation`, `Stop` (flat arrays), `PreToolUse`, `PostToolUse` (wrapped in `{ "matcher": "*", "hooks": [...] }`). No `PermissionRequest` or `SessionEnd` events today. |
| Shared agents | `agents/<role>.md` | Markdown system prompt with YAML frontmatter: `name`, `description`, `subagent: true`, `mainAgent: false`, and Antigravity native `tools` array. |
| Shared rules | `rules/AGENTS.md` | Plain markdown, no frontmatter; always on while the plugin is enabled (24 KB per-file cap). |

### Hook I/O contract

- **Input (`stdin`)**: camelCase protojson carrying `conversationId`, `cwd`, `workspacePaths`, `modelName`,
  `hookEventName`, `lastUserInput`, `invocationNum` (on `PreInvocation`), `toolCall: { id, name, args }` (on
  `PreToolUse` / `PostToolUse`), `error`, and `terminationReason` (on `Stop`).
- **Output (`stdout`)**: strictly parsed protojson. The reporter MUST always print `{}` and exit `0` so
  Antigravity never logs parse warnings or blocks execution.
- **Execution model**: **synchronous** (`"async": true` is not supported yet). Hooks block the agent loop until
  they exit, so latency matters more than in Claude Code or Codex.

### Event mapping

| Antigravity hook | Fires when | `EventType` | Notes |
| --- | --- | --- | --- |
| `SessionStart` | New conversation opens | `session_started` | Exact match. |
| `PreInvocation` | Before each model call | `prompt_received` | Only when `invocationNum === 0`; mid-turn follow-ups return `{}` immediately. |
| `PreToolUse` (`matcher: "*"`) | Before a tool executes | `tool_started` | Reads `toolCall.name`; for `invoke_subagent`, matches `toolCall.args.TypeName` against `rosterIds` to emit `subagent_started`. |
| `PostToolUse` (`matcher: "*"`) | After a tool finishes | `tool_finished` | Reads `toolCall.name`; for `invoke_subagent`, matches `toolCall.args.TypeName` against `rosterIds` to emit `subagent_finished`. |
| `Stop` | Execution loop ends for the turn | `reply_ready` | Exact match. |

Known gaps (honest, no fake signals):
- No `PermissionRequest` hook yet → permission prompts stay inside Antigravity without a desk padlock.
  Multiple-choice questions via `ask_question` still move the teammate to `blocked` ("Asked you a question").
- No `SessionEnd` hook yet → finished or closed sessions clear through the existing quiet timeouts in
  `packages/core/src/state/work-states.ts` and `seat-end.ts`.

## Decisions

### 1. New `EventSource`: `"antigravity_hook"`
Add `"antigravity_hook"` to `EVENT_SOURCES` in `packages/core/src/events/event-types.ts`. Keeps source
validation closed and explicit (Open/Closed): adding another tool later is one more entry, not new branches
in validation.

### 2. Session-level outside tool instead of roster-only `kind`
Today, `outsideToolOf(kind)` in `packages/core/src/team/outside-tools.ts` attaches an outside tool only to a
static roster character (Remy, `kind: codex-session`). Because Antigravity sessions sit on **shared** team
roles (Leo, Priya, Iris, Sam, and extras), the badge and model-rule exemption must follow the **active
session**:

- Add `outsideToolOfSource(source: EventSource): string | undefined` in `packages/core/src/team/outside-tools.ts`
  (`"codex_hook" → "OpenAI Codex"`, `"antigravity_hook" → "Antigravity"`).
- Store `readonly source?: EventSource` on `SessionState` in `packages/core/src/state/engine.ts` (updated on
  each event applied to that session).
- Expose `readonly outsideTool?: string` on `AgentDisplayState` in `packages/core/src/state/derive-agent-states.ts`,
  derived from `outsideToolOfSource(winner.source)`.
- Thread optional `outsideTool?: string` through:
  - `HarnessRow` in `packages/core/src/view/harness-words.ts` (so `outsideToolChip`, `howItRuns`, `towerRow`,
    and `permissionChips` read `row.outsideTool ?? row.member.harness?.outsideTool`).
  - `ModelAlertInput["agents"]` in `packages/core/src/models/model-alerts.ts` (exempt an agent's active
    session whenever `agent.outsideTool !== undefined` in addition to `outsideToolOf(member.kind)`).
  - `ModelRow` in `apps/web/src/office-model/model-rule.ts` (prefer `row.outsideTool ?? outsideToolOf(row.member.kind)`
    in `modelChip` and `modelLine`).
- Fix the hardcoded `"Codex"` title for outside-tool extras in `apps/web/src/store/office-store.ts`
  (`extraRows`): derive the title from `agent.outsideTool ?? outsideToolOf(extra.kind)` or the role label,
  falling back to `"Extra teammate"`.
- Keep `outsideToolOf(kind)` working unchanged so Remy (`codex-session`) keeps working and can optionally move
  to the shared team in a separate proposal.

*Trade-off:* touches `SessionState`, `AgentDisplayState`, and a few view helpers instead of creating 8
duplicate Antigravity roster entries. Sharing one team keeps the office calm, avoids duplicate desks, and
automatically supports future tools (Gemini CLI, Cursor, or moving Codex onto the shared team).

### 3. Shared role seating pool for Antigravity
The Antigravity reporter sets `agent: DEFAULT_AGENT` (`"generalist"`), `source: "antigravity_hook"`, and
`rosterHelpers: true`. Because `agentId` is `main` (`"generalist"`), `seatsOf()` in
`packages/core/src/state/derive-agent-states.ts` automatically routes Antigravity sessions through the
existing role pool (`claudePool`, to be documented as the shared role pool) and `seatThreads()`:

- Named roles (`Role: Builder`, `Role: Reviewer`, …) go to their specialist desk (Leo, Priya, …).
- Concurrent sessions of the same role — whether two Antigravity sessions or Claude Code + Antigravity —
  automatically spawn distinct extra teammates (`Nova`, `Juno`, `Milo`, …) with seeded looks and 0-token
  office life.
- Untagged Antigravity sessions sit on Sam (`generalist`) marked `roleMissing: true` so the owner can pick a
  role in the Threads panel.

### 4. Payload adapter and `PreInvocation` gating (`packages/hooks/src/antigravity-mapping.ts`)
Keep all Antigravity wire-format knowledge in one adapter module (Single Responsibility) so
`packages/hooks/src/to-event.ts` needs no Antigravity-specific branches:

- `conversationId` → `session_id`
- `cwd ?? workspacePaths?.[0]` → `cwd` (passed to existing `projectNameFor()` / `fromWindowsPath()`, which
  already convert Windows `C:\...` and `\\wsl.localhost\...` paths)
- `toolCall?.name` → `tool_name`
- `modelName` → normalized to lowercase `MODEL_PATTERN`-safe slug (verified in Task 1.1 spike; if it matches
  nothing safe or is unhelpful, omit it so core drops it cleanly as a soft fact)
- `PreInvocation`:
  - If `invocationNum !== 0`, return `null` immediately without reading `office.env` or making any HTTP call.
  - If `invocationNum === 0`, normalize to the `UserPromptSubmit` moment and pass `lastUserInput` as `prompt`
    so `toEvent()` runs the existing `firstLinesOf()` extractor locally and keeps ONLY matched closed-list
    `Role:`, `Feature:`, `Project:`, and `Agent:` values. The raw `lastUserInput` is never sent. `shareTopic`
    stays `false` for Antigravity unless explicitly opted in.
- `PreToolUse` / `PostToolUse` on `invoke_subagent`:
  - Inspect `toolCall.args.TypeName` ONLY against `rosterIds`. On a match, emit `subagent_started` (on
    `PreToolUse`) or `subagent_finished` (on `PostToolUse`) with `helper` set to that roster ID. Never read
    `Prompt` or any other argument.
- `Stop`: map to `reply_ready`.

### 5. Synchronous hook latency on Windows + WSL (verified in Task 1.1 spike)
Because Antigravity hooks run synchronously, spawning `wsl.exe` on every tool call from Windows could add
200–500 ms+ per step. Task 1.1 measures both options on the owner's machine before building the connector:

- **Option A — `wsl.exe` direct:** `wsl.exe -d "<distro>" -e "<node>" "<officeCurrent>/packages/hooks/src/antigravity-report.ts" <HookName> parks-and-recs-reporter` (mirrors `packages/hooks/src/windows-codex.ts`). Reuses the Ubuntu reporter directly, zero Windows-side code.
- **Option B — Fast Windows-side launcher / detached send:** a tiny zero-dependency script inside the plugin
  directory that reads `stdin`, immediately prints `{}` and exits (or posts directly to
  `http://127.0.0.1:<OFFICE_PORT>/events` via WSL2 localhost forwarding with a strict 400 ms timeout) while
  reading `OFFICE_TOKEN` from the owner's `office.env` (never committed or copied into git).

Choose the simplest option that keeps hook latency well under 500 ms (target <100 ms). If neither meets the
budget, stop and report back to the owner before building.

### 6. Antigravity tool vocabulary in `packages/core`
Add Antigravity's snake_case tool names to existing tables (Open/Closed):

- `packages/core/src/view/harness-words.ts` (`TOOL_KINDS`): `read_file` → `"reading"`, `edit_file` /
  `write_file` → `"editing"`, `run_command` → `"command"`, `search_web` → `"web"`.
- `packages/core/src/view/tool-words.ts` (`TOOL_PHRASES`): `read_file`, `edit_file`, `write_file`,
  `run_command`, `search_web`, `ask_question`, `invoke_subagent`, `send_message`, `exit_plan_mode`,
  `update_steps`, `update_focus`.
- `packages/core/src/view/tool-effects.ts`: automatically inherits `search`, `edit`, and `run` from
  `TOOL_KINDS` with no duplicate mapping needed.
- `packages/core/src/state/asking-tools.ts` (`ASKING_TOOLS`): add `"ask_question"`.
- `packages/core/src/view/harness-words.ts` (`TOOL_CHIP_TEXT`): add `["Antigravity", "Antigravity"]`.

### 7. Plugin generator and CLI (`antigravity-plugin.ts`, `antigravity-connect-cli.ts`)
- **Pure planner** (`packages/hooks/src/antigravity-plugin.ts`): takes the repo's `team/agents/*.md` files,
  hook command builder, and office version, and returns the exact file map to install:
  - `plugin.json`
  - `hooks.json` (named `"parks-and-recs-reporter"` block)
  - `rules/AGENTS.md` (shared company rules, plain markdown, no frontmatter, always on when plugin is enabled)
  - `agents/<role>.md` — keeps the markdown body verbatim and translates YAML frontmatter:
    - `name`, `description` preserved
    - `subagent: true`, `mainAgent: false` (Task 1.1 confirms whether `mainAgent` should remain `false`)
    - Claude tool names mapped to Antigravity native tools: `Read`/`Grep`/`Glob` → `read_file`,
      `Edit`/`MultiEdit` → `edit_file`, `Write` → `write_file`, `Bash` → `run_command`, `manage_task`,
      `WebSearch`/`WebFetch` → `search_web` (deduplicated)
    - Claude-specific `model` dropped
- **CLI** (`packages/hooks/src/antigravity-connect-cli.ts`): exposes `connect`, `disconnect`, and `status`,
  wired to `npm run office:connect-antigravity` and `npm run office:disconnect-antigravity` in `package.json`:
  - Locates `~/.gemini/config/plugins/parks-and-recs/` on macOS/Linux, and on WSL also locates the Windows
    plugin directory via `cmd.exe /c echo %USERPROFILE%` + `fromWindowsPath()` (reusing the helper pattern
    from `packages/hooks/src/windows-codex.ts`).
  - `connect`: shows the exact plugin files to be written, backs up any existing `parks-and-recs` plugin folder
    to `parks-and-recs.parks-and-recs-backup` before replacing, waits for owner confirmation (`[y/N]`), and
    writes atomically.
  - `disconnect`: removes only the `parks-and-recs` plugin directory (restoring the backup only if requested /
    otherwise leaving other plugins and `~/.gemini/config/config.json` untouched).
  - Never modifies `~/.gemini/config/config.json`.

### How this follows SOLID
- **Single Responsibility:** wire translation lives in `antigravity-mapping.ts`; plugin file generation lives
  in `antigravity-plugin.ts`; disk/CLI prompts live in `antigravity-connect-cli.ts`; tool-name display lives
  in core lookup tables.
- **Open/Closed:** adding Antigravity adds rows to `EVENT_SOURCES`, `OUTSIDE_TOOLS`, `TOOL_KINDS`,
  `TOOL_PHRASES`, and `ASKING_TOOLS` without rewriting the state engine or seating algorithm.
- **Dependency Inversion:** the reporter and CLI accept injected stdin/clock/env/send/fs/runWindows adapters,
  so every unit test runs cleanly without a live Antigravity app or Windows shell.

## Security

- **Strict allow-list extraction:** `lastUserInput` is passed solely to `firstLinesOf()` (closed-list
  role/feature/project/agent match) and immediately discarded; `toolCall.args` is never read except `TypeName`
  when `toolCall.name === "invoke_subagent"`, strictly checked against `rosterIds`; `transcriptPath` and
  `artifactDirectoryPath` are never opened or read.
- **Double validation:** every event still passes through `parseAgentEvent()` (Zod strip-unknown +
  `looksLikeSecret`) and localhost-only `OFFICE_TOKEN` authentication.
- **No command injection:** WSL distro names (`/^[\w.-]+$/`) and quoted paths use the same `quoted()` guards
  as `packages/hooks/src/windows-codex.ts`.
- **Fail open and non-intrusive:** `antigravity-report.ts` always prints `{}` and exits `0`, enforces a
  500 ms timeout, never emits `decision: "deny"`, and never modifies `~/.gemini/config/config.json`.
- **No credentials:** the office never asks for, reads, or stores Gemini or Antigravity API keys.

## Risks

- **Synchronous hook latency on Windows → WSL:** mitigated by Task 1.1 benchmarking Option A vs. Option B
  before implementing the connector.
- **Antigravity changes `modelName` or payload shape:** mitigated by fixture tests captured from real payloads
  in Task 1.1 and soft-fact `.catch(undefined)` in `agentEventSchema`.
- **Child subagent attribution:** if Antigravity spawns a child conversation for `invoke_subagent` without
  copying the `Role:` header into its first prompt, the child conversation would land on Sam while the parent
  shows the dotted hand-off line. Task 1.1 checks this directly so the behavior is known up front.

## Rollback

Two-way door:
- `npm run office:disconnect-antigravity` removes `~/.gemini/config/plugins/parks-and-recs/` (and the Windows
  copy when run on WSL), leaving all other Antigravity plugins, user rules, Claude Code, and Codex untouched.
- Reverting the code PRs removes `antigravity_hook` and the new table rows; any previously recorded notes
  remain readable as history.
