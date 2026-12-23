# Design: suggesting a specific teammate

## What was found (2026-12-23)

- `STANDING_RULES` holds 18 lines (`MAX_STANDING_RULES`), so a new rule needs one removed or joined. The rules that
  say "report only once checks have passed" and "if the owner says it is green, re-check" are one idea.
- The introduction (`packages/core/src/hires/introduction.ts`) already validates name, title, role, runsOn, model,
  project, area, shifts and sign-off, 2 KB at most, no secrets. It reaches the relay `/hires` route, which the
  owner's office reads; the Hire card, strangers and let-go already exist.
- A thread's role is read from the `Role:` line or the title tag; a word outside the eight is treated as "no role".
- A hired teammate has a desk and card but is not seated by role.

## Approach

1. **Rules and guide (core, pure data).** Join the two checks rules; add one rule: when no role fits, introduce
   one specific teammate (name, job in a few words, where it runs, model, project), say so to the owner, and use
   `Generalist` until hired; Generalist only when the work is unclear. Raise `GUIDE_VERSION`, add the changes entry,
   update the guide's role table note and the "Adding an agent" section (a thread may suggest), and the copy-this
   block, which already equals the rules by test.
2. **Introduction gains an optional `suggestedFrom`** (feature topic, same one-line check). Absent means a standing
   agent as today. Present marks the card "Suggested from a thread". The job text becomes the teammate's role label.
3. **Role label.** `first-lines` reads a role word; when it is not one of the eight and passes the plain-name check
   (letters, spaces, hyphen, at most 40), it is sent as `roleLabel` instead of being dropped. The office matches it,
   ignoring case and spacing, against hired teammates' job. Match: seat on that teammate. No match: same as today's
   "no role", plus the new choice.
4. **Seating.** A hired teammate is a seat with one thread at a time. Busy means the existing "working, no desk
   yet" state; no extras. A hired teammate who is let go leaves its threads as "no role".
5. **Office view.** The role picker gains "Ask for a specific teammate", which creates a draft Hire card (never sent
   without the owner's press) prefilled with project and feature topic. A Needs you "New teammates" row marks
   a suggestion. No new alert level; the existing quiet warnings are unchanged.

## Trade-offs

- Using the existing hire route keeps one gate and one set of limits, at the cost of the job label being free text,
  so matching is by plain name only (no fuzzy guessing).
- Not making extras of hired teammates avoids the 12/5 caps being eaten by threads; a busy specialist waits.
- SOLID: the introduction check and the seating each gain one value (open to extension), the office view only reads
  them (no new dependency direction).
