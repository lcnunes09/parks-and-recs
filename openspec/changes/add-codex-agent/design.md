# Design: Your Codex agent gets a desk

## Research: which tools can report (checked 2026-12-06)

| Tool | Mechanism | Fields we would use | Notes |
| --- | --- | --- | --- |
| OpenAI Codex (CLI, desktop app) | Command hooks in `hooks.json`: `~/.codex/hooks.json` (user), `.codex/hooks.json` (trusted project), or `[hooks]` in `config.toml`; `%ProgramData%\OpenAI\Codex\hooks.json` system-wide on Windows. On by default (`[features] hooks = false` turns them off). Hooks must be reviewed and trusted (`/hooks` in the CLI, "Review hooks" in the desktop app). | stdin JSON: `session_id`, `cwd`, `hook_event_name`, `model` (Codex extension), `tool_name`, `tool_use_id`. Never read: `tool_input`, `prompt`, `transcript_path`. | Events: `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PermissionRequest`, `SubagentStart`, `SubagentStop`, `Stop`, `SessionEnd`, plus `PreCompact`, `PostCompact`, `Interrupt`, `PreModelRequest`, `PostModelRequest` (ignored). Default timeout 600 s, `SessionEnd`/`Interrupt` 1 s. Source: https://developers.openai.com/codex/hooks (now served from learn.chatgpt.com/docs/hooks). Codex cloud hooks are enterprise-only: out of scope. |
| Gemini CLI | `hooks` object in `settings.json` | `session_id`, `cwd`, `hook_event_name`, `timestamp`, `tool_name`; no top-level model | Events `SessionStart`, `SessionEnd`, `BeforeAgent`, `AfterAgent`, `BeforeTool`, `AfterTool`, `Notification`, … Timeout in ms (default 60000). Source: https://geminicli.com/docs/hooks/reference/. Feasible; next proposal. |
| Cursor | `hooks.json` (user and project) | not verified | `cursor.com/docs/hooks` redirected to another host on 2026-12-06, so we did not rely on it. Forum reports say cloud agents skip some hooks. Re-check before proposing. |
| ChatGPT chat | No hooks. Developer mode can call a custom MCP server by URL or tunnel. | n/a | Would need the office reachable from the internet, against the localhost-only rule. Not feasible without a new security decision. |

**Why Codex first:** its hook names map almost one-to-one onto `HOOK_TO_EVENT`, it reports the model, it runs
on the same computer as the office (WSL), and it needs no network exposure, key or token spend.

## Decisions

1. **New source `codex_hook`.** Added to `EVENT_SOURCES` in `packages/core/src/events/event-types.ts`. The
   allow-list schema is unchanged otherwise, so `prompt`, `tool_input` and `transcript_path` are stripped even
   if sent. Alternative rejected: reusing `claude_code_hook` would hide where a note came from.
2. **Agent from the roster, not a new `kind` per tool.** A roster entry `id: codex`, `kind: codex-session`,
   `name: Remy`, `title: Codex`, `tool: openai-codex`. The reporter reads the roster for the agent whose kind is
   `codex-session` (Open/Closed: a second Codex-like tool adds one kind, not new branches everywhere).
   Codex helpers (`SubagentStart/Stop`) report on the Codex agent with no `helper` field.
3. **One mapping table per tool.** `packages/hooks/src/codex-mapping.ts` mirrors `hook-mapping.ts`
   (`CODEX_HOOK_TO_EVENT`). The shared reporter core (`reporter.ts`, `send.ts`, `project-name.ts`) is reused
   by injecting the table and source; no copy of the send/timeout code (DRY). `report.ts` gets a `--tool codex`
   argument.
4. **Connect/disconnect.** `npm run office:connect-codex` / `office:disconnect-codex` edit
   `~/.codex/hooks.json` (honouring `CODEX_HOME`) with the same plan → show → confirm → atomic write → backup
   flow as `connect-cli.ts`; the planning functions become tool-agnostic (`planConnect(settings, commands)`) so
   both CLIs share them. Hooks are written with the absolute `node` path and a 1-second `timeout`, so Codex's
   600 s default never applies; the reporter itself still gives up after 500 ms. After connecting, the CLI
   reminds the owner to trust the hooks with `/hooks`.
5. **Topic stays off for Codex** in this change: `UserPromptSubmit` carries the prompt, and we never read it.
6. **Model rule.** The card's model-rule check (owner's Sonnet 5.5 rule, separate change) applies only to
   agents whose kind is a Claude kind; `codex-session` shows the model as a fact.
7. **UI.** Run badge "OpenAI Codex" (a neutral chip with text, not OpenAI's logo, to avoid using their brand
   art), card line "Runs in: OpenAI Codex". Prototype v6 first, as the UX designer, then the design check.

## Risks

- **Codex renames a hook or field.** One table to change; fixture tests built from the documented payloads
  fail loudly.
- **Windows-native Codex app.** The office and reporter run in WSL. A Codex desktop app outside WSL would need
  the reporter reachable from Windows; this change covers Codex in WSL (CLI and IDE use there) and documents the
  limit. A follow-up can add a Windows hook command if she uses the native app.
- **Untrusted hooks don't run.** If she skips `/hooks` trust, Remy stays idle; the docs and connect output say so.

## Rollback

Two-way door: `office:disconnect-codex` restores `hooks.json` from the backup; reverting the PRs removes the
source and roster entry. Notes already stored with `codex_hook` stay readable as history.
