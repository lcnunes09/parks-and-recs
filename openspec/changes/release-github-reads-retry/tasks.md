# Tasks

## 1. Reads survive a hiccup (test first)

- [x] 1.1 Failing tests: GET fails once then works (carries on); GET fails 3 times (throws); 404 is not retried;
      POST is never retried; each attempt has a time limit (fake timers, injected delay)
- [x] 1.2 Add the time limit and retry to `GitHubApi.#call`; tests pass

## 2. Say the cause (test first)

- [x] 2.1 Failing tests: `explainNetworkError` for each cause code, abort, unknown; the card reason and the History
      record use it; no token or header text in the result
- [x] 2.2 Add `explainNetworkError`, use it in `release-door.ts`; tests pass

## 3. Narrow check on publish (test first)

- [x] 3.1 Failing tests: publish with an unchanged main line goes ahead without the full read; moved main line stops
      and asks again; a failing head read drafts with the real reason
- [x] 3.2 Add `headOf` to the port, the real client and the fake; use it in `publish`; tests pass

## 4. Honest stopped card (test first)

- [x] 4.1 Failing tests: stopped-by-network entry carries `readAt`; the card shows "read at <time>", not ticks
- [x] 4.2 Add `readAt` and the card text; design check with screenshots (UX designer, existing card style)

## 5. Close

- [x] 5.1 `npm test`, `npm run typecheck`, `npm run spec:validate` pass; docs updated
