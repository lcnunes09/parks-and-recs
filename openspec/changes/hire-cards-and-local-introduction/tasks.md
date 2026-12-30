## 1. UX design (before any screen code)

- [x] 1.1 **UX designer:** Design prototype for the "New teammates" waiting row in Needs you ("Review and hire"), the Hire card (creator's-words labels, rename, model-approval Hire text, 12/12 disabled state, Decline), the **New** desk mark / "New, has not reported yet" card state, and the **Let go** button with confirmation dialog.
- [x] 1.2 **Owner sign-off:** Approve the UX prototype before section 5 starts.

## 2. Shared constants and core rules (test first)

- [x] 2.1 Write failing unit tests in `packages/core/src/hires/hires.test.ts` for `MAX_HIRED = 12` and `MAX_WAITING = 5` constants, waiting-limit refusal, and replacing an existing pending request.
- [x] 2.2 Export `MAX_HIRED` and `MAX_WAITING` from `packages/core/src/hires/` and implement any helper needed; confirm core tests pass.

## 3. Server local introduction, limits, and live window sync (test first)

- [x] 3.1 Write failing tests in `apps/server/src/hires/hire-desk.test.ts` for `HireDesk.introduce()`: accepts valid local intro as `pending`, emits `hires_changed`, calls `publish(record, true)`, refuses `fileAgents` / `hired` / `retired` ids as `already-known`, replaces an existing `pending` intro without using a new slot, enforces `MAX_WAITING = 5`, and enforces `MAX_HIRED = 12` in `hire()` returning `limit-reached`.
- [x] 3.2 Implement `HireDesk.introduce()` and the 12/5 caps in `apps/server/src/hires/hire-desk.ts` and add `introduce` to `HiresPort` in `apps/server/src/hires/hire-action.ts`.
- [x] 3.3 Write failing tests in `apps/server/src/http/hires.test.ts` for `POST /hires`: requires `OFFICE_TOKEN`, enforces 2 KB cap, rejects invalid/secret payloads with `400` and fixed error reasons, returns `202` when accepted, `409` when already known, `429` when waiting queue is full, and proves a local caller using `OFFICE_TOKEN` cannot approve/decline/rename/let-go via HTTP.
- [x] 3.4 Add `POST /hires` to `apps/server/src/http/office-app.ts` and lock down/remove agent-accessible owner mutation via `POST /hires/:id`.
- [x] 3.5 Write failing tests in `apps/server/src/http/live.test.ts` verifying initial `hires` snapshot on WebSocket connect, live broadcast when `hires_changed` fires, and authenticated `hire_action` messages returning `hire_action_result` (including `limit-reached` and `name-taken`) while updating all connected windows.
- [x] 3.6 Wire `hires` snapshot, `hires_changed` forwarding, and `hire_action` handling in `apps/server/src/http/live-window.ts` and `apps/server/src/office.ts`.
- [x] 3.7 Align `apps/relay/src/mailbox.ts` (`introduce()`) with `MAX_WAITING = 5` (test first in `apps/relay/src/hires-route.test.ts`).

## 4. Reusable CLI and project snippet (test first)

- [x] 4.1 Write failing unit tests for `apps/server/src/hires/introduce-cli.ts` (reads `OFFICE_TOKEN` from `office.env`, posts to local `127.0.0.1:4317/hires` by default without relay settings, validates with `parseIntroduction`, never logs the token, handles `202` / `400` / `409` / `429` cleanly).
- [x] 4.2 Implement `apps/server/src/hires/introduce-cli.ts` and register `"office:introduce-agent"` in root `package.json`.
- [x] 4.3 Add `docs/introduce-an-agent.md` with the pasteable project instruction block for local projects (including Antigravity) and the existing relay path for cloud/remote projects.

## 5. Browser UI (after 1.2 owner sign-off; test first)

- [x] 5.1 Build the "New teammates" waiting row in Needs you and the Hire card component (creator's-words labels, rename with name-taken handling, model-approval wording, 12/12 disabled Hire, Decline), matching the approved prototype.
- [x] 5.2 Render the **New** mark on newly hired desks/portraits (`newHire: true`) and `"New, has not reported yet"` on their card, cleared on first real report.
- [x] 5.3 Add the **Let go** button with one confirmation dialog on hired teammates' cards (`kind === HIRED_KIND`), hidden for built-in roster agents.
- [ ] 5.4 Run design-check screenshots against the approved prototype and include them in the UI PR.

## 6. Verification and owner walkthrough

- [ ] 6.1 End-to-end test: local introduction -> waiting row appears in two browser windows -> rename & Hire in window 1 -> desk shows New in both windows -> first note clears New -> Let go with confirmation removes teammate and frees desk in both windows.
- [ ] 6.2 **Owner sign-off:** Walk through introducing a real agent from a local project, approving it, checking two windows agree, and letting it go.
