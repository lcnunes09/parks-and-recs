# Design: Every Codex session, in the terminal and the Windows app

## Research (2026-12-07)

| Surface | What OpenAI offers | Source |
| --- | --- | --- |
| Codex hooks | User file `$CODEX_HOME/hooks.json`; when unset, `~/.codex/hooks.json` on macOS/Linux and `%USERPROFILE%\.codex\hooks.json` on Windows. Project `.codex/hooks.json` (trusted projects only), system `/etc/codex` or `%ProgramData%\OpenAI\Codex`. Hooks are on by default (`[features] hooks = false` turns them off). Each non-managed hook must be trusted by hash: `/hooks` in the CLI, **Review hooks** or Settings > Hooks in the desktop app. Windows-only command keys: `commandWindows` / `command_windows`. | [Codex hooks](https://learn.chatgpt.com/docs/hooks) |
| ChatGPT custom MCP ("apps"/connectors) | Added on the web (Plugins, + Add custom MCP server; some sources say via Developer mode). Remote servers only (public HTTPS, Streamable HTTP/SSE), or through OpenAI's tunnel. Not on mobile. Plans vary by source (Plus and up; write actions on Business/Enterprise/Edu). The desktop app can also run local MCP servers and shares `~/.codex/config.toml` with Codex. | [DialMCP](https://dialmcp.com/blog/chatgpt-mcp), [Bento](https://heybento.ai/blog/chatgpt-connectors) (vendor blogs, they disagree in places) |
| ChatGPT "MCP events" | Your MCP server pushes events to a ChatGPT callback URL (`events/list`, `events/subscribe`, `events/unsubscribe`), to start Work tasks. Direction: **into** ChatGPT, never out. | [MCP events](https://developers.openai.com/plugins/build/mcp-events), [SmartScope](https://smartscope.blog/en/blog/chatgpt-mcp-events-dots-work-webhook-2026/) |
| ChatGPT chat activity | No hooks, webhooks or activity feed for chats on web, desktop or mobile. | None of the above mention one |

Conclusion: plain ChatGPT chats can't be shown. The only workaround (a "check in" tool ChatGPT calls when asked)
is unreliable, desktop/web only, and needs a public signed-in endpoint. We rejected it: CLAUDE.md keeps the office
on localhost, and an unreliable signal would make the office lie by omission.

## Decisions

### Windows hooks call into Ubuntu
The Windows app runs hook commands on Windows. The office and its reporter live in Ubuntu. So the Windows
hooks file gets a Windows-only command that starts the same reporter inside Ubuntu:

```
wsl.exe -e "/home/<you>/.nvm/.../node" "/home/<you>/.parks-and-recs/current/packages/hooks/src/codex-report.ts" <Moment> parks-and-recs-reporter --runs-in desktop
```

Why: one reporter, one allow-list, one place for privacy rules (Single Responsibility, no duplicated
reporter in PowerShell). The note still goes to `localhost` inside Ubuntu, so nothing is exposed.
`wsl.exe` passes stdin through, which is how Codex hands over the moment. Task 1.1 proves this and measures the
start-up time before anything else is built (the reporter must finish within half a second; `wsl.exe` start-up
is the risk). If it is too slow, we stop and report back rather than build.

### Finding the Windows folder
From Ubuntu: `cmd.exe /c echo %USERPROFILE%` then `wslpath -u`, then `.codex/hooks.json`. If Windows sets
`CODEX_HOME`, use that instead. On Mac or plain Linux (no `cmd.exe`), there is no Windows target. These are
injected as a small "locate" function so tests never call Windows.

### A third ConnectTarget
`ConnectTarget` (from add-codex-agent) already lets one planner write either Claude Code's or Codex's file
(Open/Closed). `CODEX_WINDOWS_TARGET` is a third table: same hook names as Codex, but each entry uses
`command_windows` for the `wsl.exe` line. Backup and exact restore come for free from the planner.

### Which side a note came from
Reuse the existing allow-listed `runsIn` field: `desktop` for the Windows app, `terminal` for Codex in
Ubuntu. No new event field, so `agent-events` does not change.

### One teammate per Codex session (owner feedback, 2026-12-07)
The reporter keeps naming every Codex note `codex` and sends the session id it already sends. The **office**
decides who shows it, the same place that decides for Claude threads (`one-teammate-per-thread`), so one rule
lives in one place (Single Responsibility; the reporter stays simple and needs no shared state between
sessions). In core's projection:

- The shared seating function from `one-teammate-per-thread` maps session id → teammate, given a "regular
  team" pool: the build team for Claude threads, `[codex]` for Codex. So Codex takes Remy first, never a build
  teammate, and Claude threads never take Remy. A further concurrent Codex session gets an extra teammate with
  the id `extra:<name>`.
- Names come from the shared spare list (Nova, Juno, Milo, Ada, Theo, Lux, Kai, Bea, then "Nova 2" and so on),
  shared with Claude extras so two extras never have the same name; the look (skin, hair, shirt, accessory) is picked with the
  seeded random generator, seeded by the session id, so every office draws the same person (CLAUDE.md: life
  code takes an injected, seeded generator).
- Seats: the next free new-hires seat (the same seat list Remy uses); extras free their seat when they leave.
- Leaving: on `session_ended`, or 30 minutes after the session's last note (driven by the injected clock, so
  it is tested without waiting).
- Extras carry `harness.outsideTool = "OpenAI Codex"`, so the existing chip, "Runs in" line and model-rule
  exemption apply with no new code paths (Open/Closed).
- Extras are never written to `team/roster.yaml` and have no fun wallet; their need bars and moods run on
  code only (0 tokens).

The general "extra teammates" requirement belongs to `one-teammate-per-thread`; this change only says how Codex
uses it (Remy first, then extras). If that change lands differently, this change is updated before it is built.

## Risks

- `wsl.exe` start-up may be slow on a cold Ubuntu. Mitigated by the 1.1 spike and the reporter's quiet
  time-out; Codex never waits on the office.
- If Codex changes the Windows key name, connect shows the plan first, and the tests pin today's documented
  name.
- Codex desktop surfaces might run hooks only for local work, not Cloud tasks. Cloud tasks are out of scope.
