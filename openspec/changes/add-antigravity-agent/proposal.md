# Proposal: Antigravity joins the shared team

## Why

The owner uses Antigravity alongside Claude Code and OpenAI Codex, and wants every active agent visible in one calm 3D office. Rather than isolating Antigravity into a single generic character, Antigravity should use the company's shared role profiles (Builder, Spec writer, UX designer, Reviewer, QA tester, Release keeper, Generalist, and Quick fix). That way, improving a role's instructions improves how every tool works, and parallel Antigravity sessions show up as distinct named teammates instead of crowding one desk.

This also keeps the public repository clean for anyone who forks it: connecting Antigravity runs once per computer as a single toggleable plugin, with no personal paths committed to the repository.

## What Changes

- **Shared role profiles and company rules for Antigravity.** One connect command installs a single toggleable Antigravity plugin for the whole computer containing the office's reporter hooks, the company's role instructions, and the shared working rules. Disconnecting cleanly removes the office plugin and leaves the owner's own Antigravity setup untouched. Refreshing the office updates those role profiles without overwriting the owner's custom agents or rules.
- **Antigravity joins the shared team by role, with parallel personas.** An Antigravity session working as a Builder sits at Leo's desk; a Reviewer sits at Priya's; a Spec writer sits at Iris's; an untagged chat sits at Sam's (Generalist). When several sessions need the same role at once — whether multiple Antigravity sessions or a mix of Antigravity and Claude Code — the office seats the extra work on distinct spare teammates (Nova, Juno, Milo, and so on) at their own desks, costing 0 tokens and leaving when finished. Hand-offs to roster role helpers appear on the helper's desk with a dotted line.
- **Session-level Antigravity badge and fair model display.** Any teammate currently running an Antigravity session carries an "Antigravity" badge on their name tag and a "Runs in: Antigravity" line on their card. The model reported by Antigravity is shown as a plain fact and is never flagged by the Claude team's Sonnet 5.5 rule. When that same teammate next runs a Claude Code session, the Antigravity badge disappears and the Claude model rule applies again. No Gemini or Antigravity keys are ever asked for or stored.
- **Same privacy, speed, and honest gaps.** Only allow-listed activity facts leave Antigravity: the moment, tool name, model, project name, session identifier, and matched closed-list role, feature, or project labels. Prompts, replies, code, commands, file paths, settings, and keys never leave the computer. Because Antigravity does not currently emit a permission-request hook or a session-end hook, permission dialogs stay in Antigravity without a desk padlock (while multiple-choice questions still move the teammate into "Needs you"), and finished or idle sessions clear through the existing quiet timeouts.

## Out of Scope

- Rewriting or enriching the prose inside the company's existing role definitions (handled separately once the shared plugin flow is approved).
- Moving OpenAI Codex onto the shared role team (Remy stays as-is for now; the session-level badge makes that straightforward to propose later).
- Answering Antigravity approvals or permission dialogs from the office interface.
- Reading Antigravity token usage totals from session transcripts.
- Cloud Antigravity sessions or remote relay bundling.

## Sign-off Points

- Approving this proposal and its specs before any code is written.
- Confirming the first-step latency and payload check on the owner's Windows and Linux setup before building the full connector.
- Any new dependency (none planned).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-events`: Antigravity sessions on the owner's computer become a fourth known sender.
- `activity-reporter`: one connect and disconnect command installs a single Antigravity plugin for every project, shares the team's role instructions, and reports moments, roles, and hand-offs with the same privacy and speed rules.
- `agent-state`: Antigravity sessions sit on the shared team by role (with extra teammates for parallel runs), Antigravity tools show matching desk icons and effects, and Antigravity's question step moves the teammate into "Needs you".
- `agent-harness`: the outside-tool badge, card line, and Claude model-rule exemption follow the active session so any teammate working in Antigravity shows as running in Antigravity.

## Impact

- Core office rules: one new known sender, session-level outside-tool tracking, and Antigravity tool names for icons, effects, and question detection.
- Local hooks and setup: a new Antigravity connector, reporter, and plugin installer covering macOS, Linux, and Windows (through Ubuntu).
- Office web view: session-level outside-tool badge, card line, model-rule handling, and role-appropriate titles for extra teammates.
- Documentation: setup instructions, toggling the plugin in Antigravity, and the known hook gaps.
- No new dependency. 0 LLM tokens. No Gemini or Antigravity key required.
