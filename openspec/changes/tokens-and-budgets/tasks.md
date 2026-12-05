# Tasks

## 1. Budget rules (core)

- [x] 1.1 Test then add `limits`, `localDay`, `room` and `split` (verify: "An empty wallet", "A new day", "Counting what was used")
- [x] 1.2 Test then add `starOfWeek` (verify: "Picking the star")
- [x] 1.3 Test then add `PromptFacts` and the prompt builder (verify: "A reflection after a busy day")
  - Also added `funCharge` (wallet first, then the star's bonus), `usedTokens` and `checkLines` (the line checks
    from design 4), so the server only wires them up.

## 2. Spend record and fun desk (server)

- [x] 2.1 Test then add `SpendLedger`, `SqliteSpendLedger` and the star table
- [x] 2.2 Add `@anthropic-ai/sdk` (after sign-off) and test then add `FunDesk` with a fake client: reserve, call, check lines, record (verify: "A good answer", "The call fails")
  - `@anthropic-ai/sdk` pinned to 1.12.0 (published 2026-11-20). The client has a 10 s limit and no retries, so
    "longer than 10 seconds" holds; the key is passed in, never read from the environment.
- [x] 2.3 Test then read the fun key from `.env` and turn the desk off without it (verify: "No key", "The page never holds the key")
  - The key is `ANTHROPIC_API_KEY` in the office's own settings file, `~/.parks-and-recs/office.env` (kept between
    releases, readable only by you), not a `.env` in the code folder, which each release replaces.

## 3. Live window

- [x] 3.1 Test then accept `banter` requests (roster ids only, one a minute) and answer `lines` or `none`
- [x] 3.2 Test then send evening reflections and the Monday speech as `say` from the ticker (verify: "A quiet agent")
  - A finished turn is a `reply_ready` note (there is no `turn_finished` note). Thoughts are kept in a small
    `thoughts` table, so a restart neither forgets today's thought nor writes a second one.
- [x] 3.3 Add `budget` and `star` to the snapshot

## 4. The page

- [x] 4.1 Test then let `talk` use model lines when they arrive, written lines otherwise, with the "fun tokens" mark
- [x] 4.2 Test then add the Tokens tab, the wallet line and "Today's thought" on the card, and the ★ (verify: "Reading today")
- [x] 4.3 Design check: screenshots against the prototype's Tokens tab
  - `desktop-tokens.png` matches the prototype's four cards and seven-day table. "Work tokens today" and its column
    are left out: counting work tokens is outside this change.

## 5. Docs and owner check

- [x] 5.1 Docs: how to make the fun key with a monthly limit in the Console and put it in `~/.parks-and-recs/office.env`
- [ ] 5.2 Owner check: with a key set, watch one model-written conversation and see it on the Tokens tab
