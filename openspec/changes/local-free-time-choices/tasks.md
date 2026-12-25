# Tasks

Starts after `local-fun-writer` is built and released.

## 1. Screening and parsing in core (test first)

- [ ] 1.1 Failing tests: `parseWish` trims, keeps the first sentence, caps length, rejects empty; `screenWish` returns `ok`, `soften` or `refuse` for links, commands, paths, messages/files/web/purchase requests, abusive and unsuitable text, and ordinary activities
- [ ] 1.2 Implement `parseWish` and `screenWish`; tests pass

## 2. Resolving a wish into a plan in core (test first)

- [ ] 2.1 Failing tests (seeded random generator): each category maps to its nearest fitting spot with a free seat; a full spot falls to the next fitting one; nothing free falls to a floor point; unknown activity gets the generic pose and bubble; a teammate name picks that teammate only if free; `isNew` follows the diary
- [ ] 2.2 Implement the keyword table, floor points, `categoryOf` and `resolveWish`; tests pass

## 3. Diary in core (test first)

- [ ] 3.1 Failing tests: entries merge by normalised label, count and times update, at most 20 kept, refused wishes add nothing, clearing empties it, the prompt summary lists the last five and up to three favourites
- [ ] 3.2 Implement the diary; tests pass

## 4. Choosing in the page (test first)

- [ ] 4.1 Failing tests: a valid plan is used; no reply uses dice; an urgent need overrides; work or a call to work clears the bubble and sends the agent to its desk; a late plan for a busy agent is dropped; the dice override chance and repeated labels are handled
- [ ] 4.2 Implement the plan as an extra input to `choose.ts`; tests pass

## 5. Server request (test first)

- [ ] 5.1 Failing tests: one request at a time; per-agent pause; daily cap; refused when either switch is off or the model is not available; either switch turning off discards the queue and in-flight answers; prompt holds only persona, needs, mood, time and diary labels; the answer is never executed or opened; no paid call; no purse changes
- [ ] 5.2 Implement `wish_wanted` / `wish_made` and the `free_choice` record; tests pass

## 6. Page: switch, card line, bubble, diary, Free-time log (test first)

- [ ] 6.1 Failing tests: switch greyed with Local fun off and turns off with it; card line; bubble shows plain text only; Free-time log rows; diary read and clear
- [ ] 6.2 Build from the approved prototype (Section 33 as updated by the UX designer); design check screenshots (light, dark, phone)

## 7. Owner check

- [ ] 7.1 On her computer: turn both on, watch a morning of free time, read the log and a diary, call an agent to work mid-activity, stop the service and see the dice take over
