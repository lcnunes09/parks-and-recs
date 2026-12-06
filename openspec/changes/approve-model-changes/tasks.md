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

- [ ] 3.1 Write failing tests for the approvals store (add, list, remove, per version); implement on the office database
- [ ] 3.2 Write failing HTTP tests: token required, localhost only, add only from a question answer, remove; implement the endpoints
- [ ] 3.3 Write failing projection tests for alerts from session notes, agent models and shift models, and for an alert clearing when the next note is Sonnet; implement

## 4. Ask before a bigger model (hooks)

- [ ] 4.1 Write failing gate tests: allowed model is silent; standing approval is silent; approve once, always, deny; office closed, setting off, timeout, bad reply and crash all answer "ask"; the prompt is never sent
- [ ] 4.2 Implement `model-gate.ts` with a model question kind on the question desk
- [ ] 4.3 Register the gate for the helper tool in the hook settings generator and the cloud hooks, with tests

## 5. See it in the office (page, UX designer first)

- [ ] 5.1 Update the prototype: rule line, Team model chip, card model line, Control tower column and approvals list, alert banner, Needs you model question, Tokens model column
- [ ] 5.2 Write failing tests for the chip and card words; implement in the office model
- [ ] 5.3 Build the Team chip, card line and rule line
- [ ] 5.4 Build the Control tower banner, "Not approved" column and approvals list with Remove
- [ ] 5.5 Build the Needs you model question and alert (Approve once, Always, Deny / Approve, Keep the rule)
- [ ] 5.6 Add the Tokens tab model column and fun-lines note
- [ ] 5.7 Browser tests for the scenarios in the model-rules spec, and design-check screenshots

## 6. Your checks

- [ ] 6.1 Owner check: open a session in this project and see Sam on "Sonnet 5.5"; ask for an Opus helper and answer it from Needs you
