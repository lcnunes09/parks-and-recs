# Tasks

## 1. Description rules (core)
- [ ] 1.1 Failing tests: the checks (length, plain text, no secret-looking text, no markup); resolve order (owner's
      edit, then introduction, then shipped default); the source label; empty owner edit means default
- [ ] 1.2 Implement `resolveDescription` and the validator; make the tests pass
- [ ] 1.3 Failing test then edit: shipped description for every roster agent; the eight roles equal the shared rules' role list

## 2. Introduction and Hire record
- [ ] 2.1 Failing tests: introduction with and without a description; a bad description drops only that field;
      the 2 KB limit is unchanged; an introduction never replaces an owner edit
- [ ] 2.2 Implement in the introduction and hire record parsers

## 3. Keeping and sharing edits
> Replaced: descriptions are now part of each agent's definition in `shared-agent-library` (its section 2 and 3). Do not build a separate description book or relay table.
- [ ] 3.1 Failing tests (server): edit needs the office key; saved, published to open windows, survives restart;
      reset to default; invalid text refused with fixed words
- [ ] 3.2 Failing tests (relay): computer key writes, read key reads, other keys refused; newest edit wins; caps;
      a reset travels; nothing is sent with sharing off
- [ ] 3.3 Implement the book, the settings class, the relay table and routes

## 4. The Details view
- [ ] 4.1 UX designer drawing and design check (light, dark, phone) after the owner approves this spec
- [ ] 4.2 Failing tests: third Board view lists every teammate once; extras are not listed; label of the source;
      edit one at a time; Save and Use the default; "No description yet" is not counted anywhere
- [ ] 4.3 Hire card Description field test and implementation (shared with the draft card of the other change)
- [ ] 4.4 Implement the view

## 5. Close out
- [ ] 5.1 Relay deploy and `parks-update`; the owner checks the page on two computers
