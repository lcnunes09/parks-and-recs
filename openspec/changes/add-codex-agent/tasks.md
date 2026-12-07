## 1. Design

- [x] 1.1 Prototype v6: Remy at a new-hires desk with the "OpenAI Codex" badge and "Runs in" card line (UX designer, design check)

## 2. Hear Codex

- [x] 2.1 Core: add the `codex_hook` source; a Codex note is accepted and a Gemini one refused, test first
- [x] 2.2 Roster: add Remy (`codex-session`); roster validation knows the kind, test first
- [x] 2.3 Hooks: `CODEX_HOOK_TO_EVENT` table and fixtures from the documented payloads; prompt and tool input never sent, test first
- [x] 2.4 Hooks: make the connect plan tool-agnostic (refactor, existing tests stay green)
- [x] 2.5 Hooks: `office:connect-codex` / `office:disconnect-codex` with backup and exact restore, test first
- [x] 2.6 Core: an outside tool's agent carries its tool in the harness, gets no roster model, and is never judged by the team model rule, test first

## 3. Show it

- [x] 3.1 Web: Codex badge with screen-reader text and "Runs in: OpenAI Codex" on the card, test first
- [x] 3.2 Web: model shown without the team model-rule warning for outside tools, test first
- [x] 3.3 e2e: a Codex session makes Remy work at the Codex desk
- [x] 3.4 docs/install.md: connecting Codex, trusting the hooks, and the WSL limit

## 4. Check

- [ ] 4.1 (You) Connect Codex, trust the hooks, ask Codex for something and watch Remy get to work
