# Design: Local sessions name their own branch

## Context

- The shared rules are one list, `STANDING_RULES` (`packages/core/src/guide/rules.ts`), 18 lines (13 lines plus the five
  lean habits). The cap is tested (`MAX_STANDING_RULES`).
- The guide (`docs/working-with-parks-and-recs.md`) holds the same rules and a version (`version.ts`, `GUIDE_VERSION`,
  `GUIDE_CHANGES`). A test fails until the version rises when the rules text changes.
- The in-flight change `projects-fetch-rules-themselves` (spec merged, build pull requests 503 onward) delivers the
  list by a signed fetch and one permanent line (`BOOTSTRAP_LINE`) holding the fixed safety rules. It also moves the
  guide to the next version.

## Decisions

1. **Merge, do not add.** The Technical standards pointer line already names the commit format and points at the guide.
   It gains the branch rule in the same sentence structure; no 19th line. The test that says "only this line mentions
   Conventional Commits" keeps holding.
2. **Words (the build uses these exactly, the spec holds them):** the pointer line reads "Follow the Technical
   standards section of the Parks & Recs guide: Conventional Commits for commit messages and pull request titles,
   branches named `<type>/<topic>` (for example `feat/...`, `fix/...`, `docs/...`), plus the other standards listed
   there. A session running on the owner's own computer is local even when the app names a branch for it, so it
   creates its own `<type>/<topic>` branch instead of reusing the app's name; only a cloud thread keeps the name the
   app gave it. If your project already has its own conventions, tell the owner about each difference instead of
   overwriting; never change them silently."
3. **One place for the long form.** The guide's Starting a thread section replaces its two branch bullets with one
   that says the same and what makes a session local; the Technical standards one-line list keeps pointing there.
4. **Version.** The build raises `GUIDE_VERSION` by one over the value on main at that time and adds one entry to
   `GUIDE_CHANGES`. Because the fetch change also raises the version, whichever builds second takes the next number;
   the entries stay in order. Nothing here hard-codes 9 or 10.
5. **Interaction with the fetch change.** The fetched list is `STANDING_RULES`, so this line travels with it. The
   fixed `BOOTSTRAP_LINE` is not touched; its test (no address, no key, the fixed rules) keeps passing. A project that
   cannot fetch carries only the fixed line and so misses the branch rule until it can; acceptable because it is a
   convention, not a safety rule.
6. **Dependency Inversion / one source.** Every copy (the computer's block, the Connections text, the guide's copy
   block and the fetched text) renders from the one list; the build adds no second copy of the words.

## Risks

- A session cannot always tell whether it runs locally. The rule says what local means (the owner's own computer), and
  a thread that is unsure keeps the app's name and says so once, which is today's behaviour.
- A second change raising the version at the same time can conflict on `version.ts`; the second to merge rebases and
  takes the next number.
