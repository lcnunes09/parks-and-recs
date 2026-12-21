# Tasks

## 1. Learn before building

- [ ] 1.1 With a real cloud thread, confirm: the reporter knows its session id and project; the thread reports
      `role: release-keeper`; the network secret reaches `/release-requests`-style paths. Record the findings in `design.md`
- [x] 1.2 Confirm the free relay allowance cost of the new table with an `EXPLAIN QUERY PLAN` test before wiring the line

## 2. Design (UX designer; design check before any screen code)

- [x] 2.1 Draw the "asked by" line on the Release card and the "Asked, not recognised" list (open anyway, dismiss),
      in light and dark, desktop and phone. Drawn as section 15 of the Team Area Threads design; the spec now
      follows it (owner's answers: held requests stay out of the Tower tab count and the column, Dismiss asks
      nothing first, the asker reads "held", refused requests are counted and not listed)

## 3. Core

- [x] 3.1 Failing tests: `parseReleaseRequest` accepts the valid shape and refuses extra fields, bad repo, bad version,
      secret-looking line, oversize
- [x] 3.2 Add the parser; tests pass

## 4. Relay

- [x] 4.1 Failing tests: cloud key may ask, read key may list, computer key may answer, anyone else refused;
      replace per repo; five waiting at most; 24 h expiry; answers repeat nothing the caller sent
- [x] 4.2 Routes and table (keyed reads only); push-line news; `EXPLAIN QUERY PLAN` test
- [ ] 4.3 Put the relay online through the existing update step (owner's Cloudflare sign-in)

## 5. Office

- [x] 5.1 Failing tests for each check in order, with fakes: expired, not connected, unknown or mismatched thread (held),
      not-now memory, one card per repo, the existing release checks still run
- [x] 5.2 The puller with cursor, `seen` table and restart safety; writes status back
- [x] 5.3 Held list, `open-anyway` and `dismiss` presses (window only; HTTP can never send them); forged-approval test
      (the list and presses are built and tested; the screen for them waits for 2.1)
- [x] 5.4 `askedBy` on the card entry; local `POST /releases` unchanged (regression test)
- [x] 5.6 Follow-up to 5.3 and 5.4 from the card screens (section 15 of the Team Area Threads design): failing tests,
      then code, for no confirmation step, the three reason codes, 24 h held expiry with a History line, the cap of 20
      with a dropped count, `askedBy` thread title, teammate, asked-for, wait and short id, and the stopped card keeping it
- [x] 5.7 Failing tests: held rows and the refused-today count never change Needs you, lantern, N key, tab title or
      Tower tab count; the refused count resets at local midnight; `replaced` and `dismissed` status words

## 6. Agent side

- [x] 6.1 Failing tests for the reporter subcommands (`release-request`, `status`): exit 0 on every failure, one plain line,
      nothing printed from a refusal beyond its reason
- [x] 6.2 Update `team/agents/release-keeper.md` and `docs/release-setup.md` (by-hand call becomes the fallback)

## 7. Screens (after 2.1 is approved)

- [x] 7.1 Build the line, the held list, the Releases table line ("N held · N refused today") and the words table from
      the approved drawing; design check screenshots against it (light and dark, desktop and phone); banned-words test
- [ ] 7.2 Final check with a real cloud thread: request, card opens, press Release, status reaches the thread; a stranger is held
