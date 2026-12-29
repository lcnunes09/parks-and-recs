## 1. Spike (verify before building)

- [ ] 1.1 Spike on the owner's Windows + WSL machine: capture redacted real Antigravity hook payloads (`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `Stop`, and `invoke_subagent`) to confirm exact `modelName` format and child subagent behavior, and measure hook round-trip latency (Option A: `wsl.exe` direct vs. Option B: fast Windows-side post / detached send) to stay well under 500 ms (owner helps: needs Antigravity running)

## 2. Core: event source, session-level outside tool, and tool vocabulary

- [ ] 2.1 Core (`packages/core/src/events/event-types.ts`, `parse-agent-event.test.ts`): add `"antigravity_hook"` to `EVENT_SOURCES`; verify Antigravity notes are accepted and unknown sources refused, test first
- [ ] 2.2 Core (`packages/core/src/team/outside-tools.ts`, `state/engine.ts`, `state/derive-agent-states.ts`): add `outsideToolOfSource(source)`, record `source` on `SessionState`, and expose `outsideTool` on `AgentDisplayState` so shared teammates and extras reflect the active session's tool, test first
- [ ] 2.3 Core (`packages/core/src/view/harness-words.ts`, `models/model-alerts.ts`): prefer live session `outsideTool` over static roster `kind` for the badge, card `"Runs in"` line, `permissionChips`, and Claude model-rule exemption, test first
- [ ] 2.4 Core (`packages/core/src/view/harness-words.ts`, `view/tool-words.ts`, `view/tool-effects.ts`, `state/asking-tools.ts`): add Antigravity snake_case tool names (`read_file`, `edit_file`, `write_file`, `run_command`, `search_web`, `ask_question`, `invoke_subagent`, `send_message`, `exit_plan_mode`, `update_steps`, `update_focus`) and `"Antigravity"` chip text, test first

## 3. Hooks and Antigravity plugin

- [ ] 3.1 Hooks (`packages/hooks/src/antigravity-mapping.ts` + fixtures): camelCase payload adapter, `PreInvocation` gating on `invocationNum === 0`, local `firstLinesOf()` extraction for `Role:`/`Feature:`/`Project:`/`Agent:`, `invoke_subagent` roster hand-off matching on `TypeName` only, and privacy tests proving `lastUserInput` and `toolCall.args` never leak, test first
- [ ] 3.2 Hooks (`packages/hooks/src/antigravity-report.ts`): entry point emitting `{}` to stdout, exiting `0` on all outcomes, enforcing the 500 ms timeout, and using the delivery path selected in Task 1.1, test first
- [ ] 3.3 Hooks (`packages/hooks/src/antigravity-plugin.ts`): pure plugin generator translating `team/agents/*.md` frontmatter (Claude tools to Antigravity native tools, dropping Claude `model`) into `agents/*.md`, plus `plugin.json`, `hooks.json` (`"parks-and-recs-reporter"` block), and `rules/AGENTS.md`, test first
- [ ] 3.4 Hooks (`packages/hooks/src/antigravity-connect-cli.ts`, `package.json`): add `office:connect-antigravity` / `office:disconnect-antigravity` / `status` covering macOS/Linux (`~/.gemini/config/plugins/parks-and-recs/`) and Windows from WSL (`%USERPROFILE%\.gemini\config\plugins\parks-and-recs\`), with preview, confirmation, backup, and clean removal, test first

## 4. Web and Docs

- [ ] 4.1 Web (`apps/web/src/store/office-store.ts`, `office-model/model-rule.ts`, `panels/HarnessIcons.tsx`): display session-level `"Antigravity"` badge and `"Runs in: Antigravity"` card line on shared teammates and extras, exempt active Antigravity sessions from Claude model warnings, and replace the hardcoded `"Codex"` extra teammate title with the session's outside tool / role label, test first
- [ ] 4.2 Web e2e (`apps/web/e2e/`): two parallel Antigravity Builder sessions seat on Leo and an extra teammate (both with the Antigravity badge), an Antigravity `ask_question` moves the teammate into Needs you, and a subsequent Claude Code session on Leo clears the Antigravity badge
- [ ] 4.3 Docs (`docs/install.md`, `README.md`): document connecting and disconnecting Antigravity, toggling the plugin in Antigravity Customizations, and the known hook gaps (no permission-dialog or session-end hooks yet)

## 5. Check

- [ ] 5.1 (Owner) Run `npm run office:connect-antigravity`, open two parallel Antigravity sessions in Parks & Recs (for example Builder + Reviewer, or two Builders), and confirm both appear as distinct teammates with the Antigravity badge and smooth response times
