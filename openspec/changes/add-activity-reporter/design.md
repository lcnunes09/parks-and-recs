# Design

## Context

Claude Code runs user-level hooks from `~/.claude/settings.json` for every project. Each hook receives a JSON
payload on stdin (session id, cwd, hook-specific fields such as `tool_name`, `prompt`, `tool_input`) and can
affect Claude Code through its exit code and stdout. The office server (`add-office-server`) accepts
`POST /events` with `Authorization: Bearer <token>`.

## Goals / Non-Goals

**Goals:** a tiny, dependency-free reporter; strict allow-list mapping; zero effect on Claude Code.
**Non-Goals:** cloud scheduled tasks, approval gates, any hook that returns a decision.

## Decisions

### 1. Hook → event mapping (a table, Open/Closed)

| Claude Code hook | Event type | Extra |
| --- | --- | --- |
| SessionStart | session_started | |
| UserPromptSubmit | prompt_received | prompt text dropped |
| PreToolUse | tool_started | `tool` = tool_name only |
| PostToolUse | tool_finished | `tool` = tool_name only |
| Notification | needs_attention | |
| PermissionRequest | approval_requested | |
| SubagentStart | subagent_started | |
| SubagentStop | subagent_finished | |
| Stop / SessionEnd | session_finished | |

Task 1.1 confirms these names against the current Claude Code hooks reference before coding, because hook
names and payloads change between versions; the mapping lives in one table so a rename is a one-line fix.

*Checked 2026-12-04 (code.claude.com/docs/en/hooks):* all ten names exist as spelled. A helper's type
arrives in `agent_type` (there is no `subagent_type`); inside a helper, every hook carries it. Sample
payloads with fake values are in `packages/hooks/src/__fixtures__/hook-payloads.json`.

### 2. Building the event (allow-list, never pass-through)

- `packages/hooks/src/to-event.ts`: a pure function `(hookName, payload, config, now) -> AgentEvent | null`.
  It reads only `session_id`, `cwd`, `tool_name` and `agent_type`; everything else in the payload is never
  touched. The result is checked with core's `parseAgentEvent` before sending.
- `project` = the git root folder name of `cwd` (just the name, never the path), sanitised to the id rule.
- `agentId` = the helper's type if it is on `team/roster.yaml`, else `config.defaultAgent`. Exception:
  `SubagentStart`/`SubagentStop` describe a hand-off, so they go to the character who handed off (the
  default character), while the helper's own tool use shows on the helper.
- `eventId` = a random UUID per call; `occurredAt` = local time with offset.

### 3. Sending without getting in the way

- `packages/hooks/src/report.ts` runs as `node <path>/report.ts <HookName>`; reads stdin; sends with
  `fetch(..., { signal: AbortSignal.timeout(500) })`; swallows every error; always exits 0 and prints nothing,
  so it can never block, deny or alter a tool call.
- Hooks are registered with `"async": true` where supported, so Claude Code does not wait at all.
- Token and port come from `$OFFICE_HOME/office.env` (created by the server).

### 4. Install and uninstall

- `npm run office:connect-claude`: reads `~/.claude/settings.json`, shows a diff of the hook entries it will
  add (each tagged with `"parks-and-recs"` in the command path), writes a timestamped backup, asks y/N.
- `npm run office:disconnect-claude`: removes only entries whose command contains the tag, leaving the
  owner's own hooks untouched; tests prove a round trip restores the file byte-for-byte.

### 5. Default character

- Proposal sign-off picks it. Recommended: add `generalist` to `team/roster.yaml` with its own base
  definition, so the Builder only lights up for real Builder work.

## Security

- Allow-list extraction: the reporter never reads `prompt`, `tool_input`, `tool_response` or `transcript_path`.
- Paths never leave the machine; only the repo folder's name.
- Exit code 0 and no stdout, always: the reporter cannot approve, deny or inject anything.
- Token read from a 0600 file; never logged.

## Risks / Trade-offs

- [Hook names/payloads change] → single mapping table plus a contract test with recorded sample payloads.
- [Node start-up cost per hook, ~50 ms] → async hooks; acceptable versus a compiled binary.
- [Settings file edited by other tools] → uninstall removes only tagged entries; backup kept.

## Migration Plan

New; disconnect command reverts it.
