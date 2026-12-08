# Tasks

## 1. Pull request fact

- [x] 1.1 Failing tests: the event accepts `owner/repo#42`, drops look-alikes (spaces, other hosts, `#0`, huge numbers), and the engine keeps the latest one per session
- [x] 1.2 Add the soft fact and `pullRequestUrl()`; pass it through the relay
- [x] 1.3 Failing reporter tests: `gh pr create` output and a `gh api` POST to `/pulls` send the fact; an unrelated command printing an address sends nothing; no output text leaves
- [x] 1.4 Add the reporter step

## 2. The resolver

- [x] 2.1 Failing tests for each scenario in `specs/for-you/spec.md` (PR, thread, both, thread only, none, look-alike)
- [x] 2.2 Add `showMeTarget()` and make the tests pass

## 3. The trays

- [x] 3.1 Failing component tests: "Show me" opens the PR or thread, "Open the thread" is gone from For you and Needs you, "Thread" appears only with both, "No link yet" when neither
- [x] 3.2 Update both trays to use the resolver; remove `AnswerPlace` from the entries (keep it on the card)
- [x] 3.3 Update the prototype entries and the design-shots; check against the approved prototype

## 4. Check

- [x] 4.1 `npm test`, `npm run typecheck`, `npm run lint`, `npm run spec:validate`

## 5. Same links in the Threads panel

- [x] 5.1 Failing test: the resolver gives the badge words "PR 246" for a pull request, and none otherwise
- [x] 5.2 Add the badge words to `showMeTarget()`; the Threads panel (its own change) draws them
