# Tasks

Starts after `local-fun-writer` is built and released.

## 1. Menu and validation in core (test first)

- [ ] 1.1 Failing tests: menu lists possible entries only (full spot, nobody to chat with); `validatePick` accepts ids in that menu and rejects everything else (text, paths, commands, links, another menu's id)
- [ ] 1.2 Implement `buildMenu` and `validatePick`; tests pass

## 2. Choosing in the page (test first)

- [ ] 2.1 Failing tests: valid pick used; no reply uses dice; urgent need overrides; work cancels the break; repeated picks are broken up by the dice
- [ ] 2.2 Implement the pick as an extra input to `choose.ts`; tests pass

## 3. Server request (test first)

- [ ] 3.1 Failing tests: one request at a time; refused when either switch is off or the model is not available; prompt holds only persona, needs, mood, time, menu and the last picks; no paid call; no purse changes
- [ ] 3.2 Implement `choice_wanted` / `choice_made` and the `free_choice` record; tests pass

## 4. Page: switch, card line, Last choices (test first)

- [ ] 4.1 Failing tests: switch greyed with Local fun off and turns off with it; card line; Last choices list
- [ ] 4.2 Build from the approved prototype; design check screenshots (light, dark, phone)

## 5. Owner check

- [ ] 5.1 On her computer: turn both on, watch a morning of choices, read the list, stop the service and see the dice take over
