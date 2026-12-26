# Tasks

> Status (2026-12-26): sections 1 to 3 are replaced by `shared-agent-library` (its sections 1 to 3, built). The
> Details view in section 4 is built as part of the library work. Only 4.3 and 5.1 remain, and 4.3 now applies to
> agents introduced from outside the office only (no "Ask for a specific teammate" card exists any more).

## 1. Description rules (core)
- [x] 1.1 (replaced by the library) Failing tests: the checks (length, plain text, no secret-looking text, no markup); resolve order (owner's
      edit, then introduction, then shipped default); the source label; empty owner edit means default
- [x] 1.2 (replaced by the library) Implement `resolveDescription` and the validator; make the tests pass
- [x] 1.3 (replaced by the library) Failing test then edit: shipped description for every roster agent; the eight roles equal the shared rules' role list

## 2. Introduction and Hire record
- [x] 2.1 (replaced by the library) Failing tests: introduction with and without a description; a bad description drops only that field;
      the 2 KB limit is unchanged; an introduction never replaces an owner edit
- [x] 2.2 (replaced by the library) Implement in the introduction and hire record parsers

## 3. Keeping and sharing edits
> Replaced: descriptions are now part of each agent's definition in `shared-agent-library` (its section 2 and 3). Do not build a separate description book or relay table.
- [x] 3.1 (replaced by the library) Failing tests (server): edit needs the office key; saved, published to open windows, survives restart;
      reset to default; invalid text refused with fixed words
- [x] 3.2 (replaced by the library) Failing tests (relay): computer key writes, read key reads, other keys refused; newest edit wins; caps;
      a reset travels; nothing is sent with sharing off
- [x] 3.3 (replaced by the library) Implement the book, the settings class, the relay table and routes

## 4. The Details view
- [x] 4.1 UX designer drawing and design check (light, dark, phone) after the owner approves this spec
- [x] 4.2 Failing tests: third Board view lists every teammate once; extras are not listed; label of the source;
      edit one at a time; Save and Use the default; "No description yet" is not counted anywhere
- [ ] 4.3 Hire card Description field test and implementation (shared with the draft card of the other change)
- [x] 4.4 Implement the view

## 5. Close out
- [ ] 5.1 Relay deploy and `parks-update`; the owner checks the page on two computers
