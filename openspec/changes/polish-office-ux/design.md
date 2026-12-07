# Design: Polish the office's pages

Technical notes for the builder; the proposal and the spec are the product view.

## Left column (1, 2)
`.floating .side` uses `flex: 1 1 0` for Team and Chat. Give Team `flex: 3 1 0` and Chat `flex: 2 1 0`, keep
`min-height` on Team at about five rows (`calc(2.4rem + 4 * 3rem)`), and cap For you with Needs you's 45% together
(the sum is what squeezes Team today). The `hint` paragraph in `NeedsYouTray` becomes one `small` line rendered once
after the list; `ModelNeeds` items render the same `Avatar` + name + `ProjectChip` shape as gates (the alert's
project is the agent's current project).

## Phone (3)
Below 761px the column renders closed to its summary by default (`aria-expanded` on the summary, stored per
window like the other folds). Tab labels come from the `Tab` list, with a short label for the Control tower
(`Tower`). The Needs you button moves to the top right, under the summary. `BoardTab` renders `<ul class="board-cards">`
under the same breakpoint with CSS only (the table stays the source of truth for desktop and screen readers, so
the cards are the same data drawn as a grid via `display: block` on rows).

## Quiet pages (4, 5)
A shared `NothingReported` note, driven by "no row has work tokens" and "fun budget off". Rows render "—".
`doingNow` returns `undefined` when it equals the status word; the cell shows a dash. `TokensTab` heading becomes
"Tokens" (the e2e and unit tests that look up the heading change with it). The plan meter card gets a `compact`
variant when `reading === undefined`.

## Contrast (6)
Introduce `--orange-ink` (#a8420a on light, #ffb27a on dark: both over 4.5:1) for text, and `--need-fill`
(#c2410c, 5.2:1 with white) for the Needs you button. A unit test computes the ratio from the tokens in
`styles.css` so a future colour change cannot slip below 4.5:1.

## Room labels (7)
Labels are positioned in screen space by the scene each frame. After projecting, a small pass (sort by y, then push
a tag up by its height when its box overlaps one already placed) keeps tags apart; it is a pure function
(`spreadLabels`) with its own tests. Bubbles are drawn only for the picked agent and for `blocked` agents.

## Agent card (8)
`AgentCard` drops the "Session going" row when it equals "How long", prints the model once from the existing
`modelLine`, and renders need bars only when the life state has them (the office life reports 0..1 per need; before
the first tick it reports none).

## Projects (9)
`ProjectsTab` already receives `lastWork`; show it on every card and name the waiting agent from the same
rows that give the count.

## Tests
Each item is tested first: panel unit tests for 2, 4, 5, 8, 9; a pure test for `spreadLabels`; a contrast test for
6; a browser test with a 390px viewport and a 900px viewport (heights measured) for 1 and 3, using the existing
design-shots run so the screenshots show the result.
