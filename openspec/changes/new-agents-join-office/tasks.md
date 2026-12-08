## 1. Learn before building

- [ ] 1.1 Read how Otto's three scheduled tasks send their run notes today (outside this repository) and record the exact pattern in `design.md`
- [x] 1.2 Pin today's behaviour with a failing-then-passing test: a note from an unknown name draws no teammate
- [ ] 1.3 (With you, 5 minutes) Check whether a scheduled task's cloud environment can reach the relay with the network secret, and whether the setup line runs there; record the answer in `design.md`

## 2. Design (UX designer, design check before any screen code)

- [ ] 2.1 Prototype: the hire card in Needs you, "New, has not reported yet" at a desk, the hired card lines (whose words), Let go with its confirmation, the "let go, still reporting" line. This pull request draws no screens
- [ ] 2.2 Design check screenshots on every screen pull request, against the approved prototype

## 3. Core and relay (test first)

- [x] 3.1 Core: `parseIntroduction` with accepted and refused fixtures (secrets, markup, long fields, unknown action words, extra fields stripped)
- [x] 3.2 Server: the team list rebuilds when the hired list changes (desks kept, no restart); seat-book and existing e2e stay green
- [x] 3.3 Relay: `hires` table, `POST /hires`, `PUT /hires/:id`; cloud key can submit but not approve; query-plan test shows no whole-table read
- [x] 3.4 State: hired agents follow the usual states; "new, not reported yet"; scheduled hire is off shift between runs
- [x] 3.5 Server: strangers held aside for 24 hours, one Needs-you item per name; held notes join the history on hire
- [x] 3.6 Server: limits (12 hired, 5 waiting, desks), name collisions get a free name, retired ids dropped at the door and counted

## 4. Approval and model

- [x] 4.1 Server: Hire, Decline, rename, change look, fun budget switch; Opus or Fable records a standing approval through the existing approvals
- [x] 4.2 Core: hired agents skipped by thread seating and extras (tests with a role line naming a hire)

## 5. Reporting

- [ ] 5.1 Standard report step for scheduled and cloud agents (curl only, no checkout), with a test that it sends only allowed facts
- [ ] 5.2 Standard introduction step and skill text for the creator, plus the paragraph a creator appends to an agent's own instructions
- [ ] 5.3 (Second phase) On-computer reporter reads the hired ids list; tests with a hired helper type

## 6. Show it (after 2.1 is approved)

- [ ] 6.1 Web: hire card, new/not-yet-reported mark, whose-words card lines, Let go, Control tower line
- [ ] 6.2 e2e: introduce, see the request, hire, see the desk on two windows, first note, let go, notes ignored
- [ ] 6.3 Docs: how to create an agent that joins the office; update the cloud relay guide

## 7. Check

- [ ] 7.1 (You) Ask Claude for a new scheduled agent, approve the hire, and watch it appear and then run
