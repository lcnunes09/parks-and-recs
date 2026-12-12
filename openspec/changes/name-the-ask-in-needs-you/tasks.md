# Tasks

Test first in every task: write the failing test, make it pass, then tidy.

## 1. Core: say why a session waits

- [ ] 1.1 Engine records the reason a session is blocked (`permission`, `question`, `attention`) and the tool name for a permission request. Verify: engine tests per scenario.

## 2. The thread rows

- [x] 2.1 `threadRows` returns title ("Untitled thread" when unnamed, with project and place), ask wording, links, holder, steps, legend and waiting time. Verify: table-driven tests including "never says ready or merge", "only the steps the chain has, none when unknown", "no link when no address".
- [x] 2.2 Order: project by waiting count, then waiting, working, quiet, waiting for a teammate. Verify: one test per ordering scenario.
- [ ] 2.3 `needsYouQueue`, the lantern, the jump key and the tab count read the same rows, before any filter. Verify: existing alert tests plus a hidden-project case.

## 3. Screens (match the approved prototype)

- [x] 3.1 Threads panel: project headers (fold), rows with title, badge, Thread link, holder, steps, unfold list. Verify: component tests and design-shots.
- [x] 3.2 Allow and Not now where answering from the office is available, through the existing answer path. Verify: component tests; nothing is answered without a press.
- [x] 3.3 "All projects" checklist, "Show all", "Team details" link and free teammates at the bottom. Verify: component tests.
- [x] 3.4 Grow with waiting threads, chat two-line minimum, phone fold. Verify: browser tests at desktop and phone width.

## 3b. Approve a step with no pull request

- [x] 3b.1 Approve shows only on a step with no pull request where the office can record it, calls the existing stage approval, and approves only on your press; otherwise the row links to the thread, and a step with a pull request never shows it. Verify: unit and component tests per scenario.

## 4. Check and archive

- [ ] 4.1 `npm test`, `npm run typecheck`, `npm run spec:validate` pass; the owner checks the panel in her office.
- [ ] 4.2 Release keeper archives the change.
