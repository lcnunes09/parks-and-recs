# Design: the shared agent library

## Context (read from the repository and the feasibility report, 2026-12-23)

- A thread's role is a label read by the reporter (`packages/hooks/src/first-lines.ts`: `Role:`, `Feature:`,
  `Project:` and the title tag). The office never writes into a thread.
- Instructions reach threads only from the starter, the pasted rules block (`packages/core/src/guide/rules.ts`,
  18 lines, full) and, locally, `team/agents/*.md` linked into `~/.claude/agents/`.
- `GUIDE_VERSION`/`GUIDE_CHANGES` already model "a version a project can be behind"; the guide rule says to tell the
  owner, never apply silently. Agent versions reuse the same idea.
- Descriptions and hires already travel through the relay with the computer key (write) and read key (read).
- Spec PR 457 (agent-details-page, unbuilt) stores descriptions in its own book and relay table. Spec PR 456 is
  unbuilt. Both are changed here before anything was built, so no data migration exists.

## Decisions

1. **One record per agent.** `AgentDefinition { slug, name, short (<=90), description (<=240), rules (<=8 KB),
   model, tools, projects[] (recommended for), shared (bool), version (int), changedAt }`. Rules are plain text in
   four headed parts (`Role`, `Mission`, `Core directives`, `Workflow`); the editor offers the headings but only
   checks length and safety, not shape (Open/Closed: a fifth heading needs no code).
2. **Shipped defaults stay in the repo.** `team/agents/<slug>.md` gains `version:` and `short:` front-matter keys
   (Claude Code ignores unknown keys; a test proves the six files still parse as helpers). The eight roles map to
   these files plus Generalist and Quick fix (two new small files). A parser in core turns a file into a record.
3. **Effective definition.** `resolveDefinition(shipped, ownerVersions)` returns the owner's latest version if one
   exists, else the shipped one; also returns the source label ("Default", "Edited by you", "Proposed by the
   retrospective") and whether a newer shipped version exists (`shippedVersion > baseShippedVersion` recorded when
   the owner first edited). A newer shipped version is offered, never applied. Pure, tested alone.
4. **Storage.** Office database table `agent_versions(slug, version, record_json, changedAt, source)` (append only,
   last 20 kept per slug) plus the current pointer. `AgentLibrary.save(slug, draft)` validates, increments the
   version only when rules, description or short changed, saves, and publishes `agent_library_changed` on the bus.
   Only a request carrying the office key can call it; notes, introductions and the retrospective call a separate
   `propose()` that only stores a *proposal* row. Accepting a proposal is an owner-key call that runs `save`.
5. **Validation (shared with 457's description checks).** `oneLine`-style checks for short/description; rules:
   control characters stripped, no secret-looking strings (same detector as notes), no HTML/script markup, size
   cap. A refusal gives fixed words and never echoes the text.
6. **The shared address.** Relay table `agent_library` (same pattern and caps as `/hires`): `PUT /library/:slug`
   (computer key, includes `version`, `changedAt`, `shared`), `GET /library` (read key, changes since). New
   **public read-only routes** keyed by an unguessable library id (128-bit random, made once per owner, kept in the
   relay): `GET /l/<id>/index` returns, for the asking project (`?project=<name>`), the list of shared agents with
   short line, version and whether recommended for that project; `GET /l/<id>/<slug>` returns the rules as plain
   text with a first line `version: N`. Only `shared` agents are served. No cookies, no tokens, `text/plain`,
   rate-limited by the relay's existing guard, counted by the relay's self-count (relay-usage-watch). The id can be
   rotated (breaks the old address; the Connections copy updates).
7. **Guide v7.** One rule line replaces the freed line: "If the owner named an agent, or your role is not one of
   the eight, read the agent library at the address in your instructions (the index lists agents for your project),
   follow the matching agent's rules, and add the top line `Agent: <name>@<version>`. If you cannot read it,
   carry on as the plain role and say so." Lines 3 and 4 (checks green) are joined. The library address is a
   separate **line the Connections card adds to the owner's copy-this block** (`Agent library: <address>`), not
   to the public guide, so the public text stays identical for everyone and holds no address.
8. **Reporting the version.** `first-lines.ts` reads an `Agent: <name>@<int>` line in the same group as `Role:`, `Feature:` and `Project:` (a `Thread title:` line between them is skipped; the first Agent line decides) with the same
   checks as `Project:` (plain, short; the version must be digits). The event carries `agent` and `agentVersion`
   only. The server compares with the current version for the quiet "newer version exists" note. It is a claim by
   the thread; the row says "reported", never "verified".
9. **Seating.** The role label of a thread naming a library agent (matched on name, ignoring case and spacing,
   nothing more) shows that agent's portrait and name on its desk **as a label**, using today's extras rules (one
   desk per role-thread; a hired job is not handled specially). No hired-job seating from 456. A name that matches
   nothing is held as "no role", as today.
10. **Local computers.** Threads on the owner's computer follow the same pointer. For helpers handed work by a
    session, `parks-update` regenerates `~/.parks-and-recs/agents/*.md` from the library (version in each file's
    header) and the existing link step points `~/.claude/agents/` at that folder. One new command step, no daemon.
11. **Retrospective.** `weekly-retrospective` already restricts suggestions to a teammate's own instructions and
    to "never widen". Its "accept" now calls `propose()`/accept on the library so the change is a version with a
    before/after diff in Details and Needs you; "never widens" is enforced by comparing the allowed tools and
    model fields, which a proposal may not change.
12. **Retired work.** Delete `openspec/changes/suggest-specific-agent-when-none-fits` in this PR (nothing from it was
    synced into main specs or built, so a REMOVED delta has nothing to remove). In `agent-details-page/tasks.md`
    section 3 is marked replaced by this change's storage (tasks 2.x here).

## Why the smallest real mechanism is a pull from a shared address

Alternatives considered: push into threads (impossible, platform), a repository file per edit with a pull request
(safe but every edit waits for a merge and the office would need a write key), pasting the full text in each
project (per-project work for every edit). The chosen path costs the owner nothing per project after the one-time
paste and stays honest: the thread chooses to read at the start; failure falls back to the plain role.

## How this follows SOLID

- `parseDefinition`, `resolveDefinition`, `AgentLibrary` (validate/save/history), the relay routes and the Details
  editor are separate pieces with one job each. Proposals reuse `save` through an owner-only accept step rather than
  a second writer (Dependency Inversion: the retrospective depends on a small `ProposeVersion` interface).
- New headings or fields extend the record without touching the validator (Open/Closed).

## Security

- Writing requires the office key (local) or computer key (relay). The public routes are read-only, serve only
  `shared` agents, return plain text, and echo nothing from the request. The library id is a capability: unlisted,
  rotatable, never in the public guide. Rules text is *instructions to agents*, so the relay accepts it only from
  the owner's computer key, keeps history, and the Details page shows who/when for every version so an
  unexpected change is visible and restorable.
- A thread treats the text as the owner's rules inside the existing boundaries (never merge, never include
  secrets); reading it never gives a thread new permissions; the model rule and approval gates stay enforced by
  the hooks, not by this text.
- Fail closed: if the address cannot be read, a thread continues as the plain role and says it could not read it.
- No tokens or personal details are in any definition by rule; the secret detector runs on every save.

## Open points for the build

- Whether the cloud project's network setting reaches the relay host (task 6.2 checks one real project).
- Whether Claude Code keeps ignoring unknown front-matter keys in agent files (task 1.2 test, plus one real run).
