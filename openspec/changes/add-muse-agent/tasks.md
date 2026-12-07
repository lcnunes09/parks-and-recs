## 1. Design

- [ ] 1.1 Prototype v6: Mira at a new-hires desk with the "Meta Muse" badge, "Runs in: Meta Muse (Edge)", "Model: not shared by Muse" an extra Muse teammate, and the free card line (UX designer, design check screenshots)

## 2. Learn what Muse looks like in Edge

- [ ] 2.1 (With you, 5 minutes) Click "Let Muse control this tab" in Edge and note what changes in the tab strip or window (tab group and title, tab mark, new tab, top bar); record the answer in design.md (side panel only: done 2026-12-07, not visible)

## 3. Hear Muse

- [ ] 3.1 Core: add the `muse_browser` source and refuse any other type or extra field from it, test first (accepted / refused fixtures)
- [ ] 3.2 Core + roster: add Mira (`muse-browser`) and the "Meta Muse" outside-tool row; roster validation knows the kind, test first
- [ ] 3.3 Server: `muse.env` key and `POST /events/muse`; Muse key refused on every other route, office key refused here, unset key refuses all, wrong Origin refused, test first
- [ ] 3.4 Helper: pure signal machine (open in front, one random label per task group, working, finished, quiet after 10 minutes, other tabs ignored), test first with fake tab snapshots
- [ ] 3.5a State: one teammate per Muse task (Mira first, extras from the shared pool, leave on finish or 30 quiet minutes, never Claude or Codex teammates), "Muse is open" vs working, free when nothing is seen, test first
- [ ] 3.5 Helper: Edge adapter and sender with 500 ms timeout and silent failure; a test asserts the manifest asks for no `tabs`, `scripting`, `webRequest`, cookies or content scripts
- [ ] 3.6 Hooks/CLI: `office:connect-muse` / `office:disconnect-muse` (prints key and steps; disconnect kills the old key), test first

## 4. Show it

- [ ] 4.1 Web: badge with screen-reader text, card lines (incl. "The office only sees Muse working in Edge"), no model-rule warning, test first
- [ ] 4.2 e2e: one Muse task makes Mira work; a second makes an extra Muse teammate appear; finishing it makes them leave; quiet sends Mira back to office life
- [ ] 4.3 docs/install.md and docs/windows-wsl.md: connecting Muse, loading the helper in Edge, what the office can and can't see

## 5. Check

- [ ] 5.1 (You) Load the helper in Edge, ask Muse for a task, and watch Mira get to work; run two tasks and see two teammates; use Muse on your phone and see Mira free
