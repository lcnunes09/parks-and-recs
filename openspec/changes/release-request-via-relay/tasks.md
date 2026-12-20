# Tasks

## 1. Learn before building

- [ ] 1.1 With a real cloud thread, confirm: the reporter knows its session id and project; the thread reports
      `role: release-keeper`; the network secret reaches `/release-requests`-style paths. Record the findings in `design.md`
- [ ] 1.2 Confirm the free relay allowance cost of the new table with an `EXPLAIN QUERY PLAN` test before wiring the line

## 2. Design (UX designer; design check before any screen code)

- [x] 2.1 Draw the "asked by" line on the Release card and the "Asked, not recognised" list (open anyway, dismiss),
      in light and dark, desktop and phone. Drawn as section 15 of the Team Area Threads design; the spec now
      follows it (owner's answers: held requests stay out of the Tower tab count and the column, Dismiss asks
      nothing first, the asker reads "held", refused requests are counted and not listed)

## 3. Core

- [ ] 3.1 Failing tests: `parseReleaseRequest` accepts the valid shape and refuses extra fields, bad repo, bad version,
      secret-looking line, oversize
- [ ] 3.2 Add the parser; tests pass

## 4. Relay

- [ ] 4.1 Failing tests: cloud key may ask, read key may list, computer key may answer, anyone else refused;
      replace per repo; five waiting at most; 24 h expiry; answers repeat nothing the caller sent
- [ ] 4.2 Routes and table (keyed reads only); push-line news; `EXPLAIN QUERY PLAN` test
- [ ] 4.3 Put the relay online through the existing update step (owner's Cloudflare sign-in)

## 5. Office

- [ ] 5.1 Failing tests for each check in order, with fakes: expired, not connected, unknown or mismatched thread (held),
      not-now memory, one card per repo, the existing release checks still run
- [ ] 5.2 The puller with cursor, `seen` table and restart safety; writes status back
- [ ] 5.3 Held list, `open-anyway` and `dismiss` presses (window only; HTTP can never send them); forged-approval test;
      no confirmation step; reason codes; 24 h held expiry with History line; cap of 20 with dropped count
- [ ] 5.5 Failing tests: held rows and the refused-today count never change Needs you, lantern, N key, tab title or
      Tower tab count; the refused count resets at local midnight
- [ ] 5.4 `askedBy` on the card entry (thread title, teammate, asked-for, wait, short id); local `POST /releases`
      unchanged (regression test); stopped card keeps it; column row line

## 6. Agent side

- [ ] 6.1 Failing tests for the reporter subcommands (`release-request`, `status`): exit 0 on every failure, one plain line,
      nothing printed from a refusal beyond its reason
- [ ] 6.2 Update `team/agents/release-keeper.md` and `docs/release-setup.md` (by-hand call becomes the fallback)

## 7. Screens (after 2.1 is approved)

- [ ] 7.1 Build the line, the held list, the Releases table line ("N held · N refused today") and the words table from
      the approved drawing; design check screenshots against it (light and dark, desktop and phone); banned-words test
- [ ] 7.2 Final check with a real cloud thread: request, card opens, press Release, status reaches the thread; a stranger is held
