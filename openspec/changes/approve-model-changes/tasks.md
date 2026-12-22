# Tasks

## 1. The rule in one place (core)

- [x] 1.1 Write failing tests for `modelFamily`, `tierOf` and `modelWords` (Sonnet/Haiku allowed; Opus, Fable and unknown need your OK; aliases and dated ids)
- [x] 1.2 Implement `model-policy.ts` and make them pass
- [x] 1.3 Write failing tests for `verdict` with and without a standing approval, including a newer version asking again; implement

## 2. Every agent has a model (roster)

- [x] 2.1 Write failing roster tests: `defaults.model`, per-agent and per-shift `model`, a bad model name names its agent
- [x] 2.2 Parse and validate the new fields; add `effectiveModel`
- [x] 2.3 Write a failing test that every definition's `model:` matches the roster; add `model: claude-sonnet-5-5` to the roster default, each definition and Otto's three shifts
- [x] 2.4 Add `"model": "claude-sonnet-5-5"` to the project's Claude Code settings and the cloud copy, with a settings test

## 3. Standing approvals and alerts (server)

- [x] 3.1 Write failing tests for the approvals store (add, list, remove, per version); implement on the office database
- [x] 3.2 Write failing HTTP tests: token required, localhost only, add only from a question answer, remove; implement the endpoints
- [x] 3.3 Write failing projection tests for alerts from session notes, agent models and shift models, and for an alert clearing when the next note is Sonnet; implement

## 4. Ask before a bigger model (hooks)

- [x] 4.1 Write failing gate tests: allowed model is silent; standing approval is silent; approve once, always, deny; office closed, setting off, timeout, bad reply and crash all answer "ask"; the prompt is never sent
- [x] 4.2 Implement `model-gate.ts` with a model question kind on the question desk
- [x] 4.3 Register the gate for the helper tool in the hook settings generator and the cloud hooks, with tests

## 5. See it in the office (page, UX designer first)

- [x] 5.1 Update the prototype: rule line, Team model chip, card model line, Control tower column and approvals list, alert banner, Needs you model question, Tokens model column
- [x] 5.2 Write failing tests for the chip and card words; implement in the office model
- [x] 5.3 Build the Team chip, card line and rule line
- [x] 5.4 Build the Control tower banner, "Not approved" column and approvals list with Remove
- [x] 5.5 Build the Needs you model question and alert (Approve once, Always, Deny / Approve, Keep the rule)
- [x] 5.6 Add the Tokens tab model column and fun-lines note
- [x] 5.7 Browser tests for the scenarios in the model-rules spec, and design-check screenshots

## 6. Your checks

- [ ] 6.1 Owner check: open a session in this project and see Sam on "Sonnet 5.5"; ask for an Opus helper and answer it from Needs you

## 7. Rework: the calm model note (spec update after the first build)

- [x] 7.1 Update the prototype and the design check with the Models group, the note, the approvals list and the thread/project/teammate buttons (UX designer, from section 18 of the design page)
- [x] 7.2 Write failing tests that a model note never counts toward the Needs you number, lantern, N key or tab title, while a helper question still does; move notes out of the Needs you queue
- [x] 7.3 Write failing tests for approvals with a scope (thread, project, teammate): matching, a thread approval ending with its thread, the project button covering several threads, migration of the old teammate approvals; implement the table change and endpoints
- [x] 7.4 Write failing gate tests: a thread or project approval matches only when the session or project is known; an unknown session or project asks; "Allow once" stores nothing; the three new question buttons; implement
- [x] 7.5 Join each note to its thread row (title, project, pull request, link, "Untitled session") and add where the session runs; write failing tests; implement
- [x] 7.6 Build the Models group: calm look, "Nothing is stopped", no red, two notes whole and "Show N more", one project button per project, the quiet line after an allow
- [x] 7.7 Build the help text with Copy for each kind (your computer, cloud thread, shift, roster, other tool), fixed strings only; remove "Keep the rule" and its tests
- [x] 7.8 Rewrite the row chip ("<model> · not approved", dashed, calm), the Control tower line and the approvals list words with their reach
- [x] 7.9 Browser tests for the scenarios in the model-rules spec, and design-check screenshots in light and dark, desktop and phone
- [ ] 7.10 Owner check: switch a test thread to Opus, see the note in the Models group without the Needs you number changing, allow it for the thread and see it listed in the Control tower
- [x] 7.11 Shrink the model note to a small warning with one Dismiss button: remove the plan-limit line, the /model help with Copy, the pasteable switch message and the three allow buttons from the note; Dismiss hides that thread on that model until the thread ends or its model changes; write failing tests first, including that nothing is recorded and the warning stays out of the Needs you count
- [ ] 7.12 Give Dismiss and "Show N more" the quiet outlined pill look drawn in the model-warning button drawing (no fill, thin line, 12px, 28px tall, 44px tap area on a phone, focus ring), light and dark; write the failing check first (the button is not the browser's default look), then update the design-check screenshots in `docs/design/model-notes/`
