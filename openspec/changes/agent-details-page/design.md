# Design: teammate descriptions and the Details view

## Context (read from the repository, 2026-12-23)

- The Board already switches between "threads" and "teammates" (`BoardTab`); a third value fits the same control.
- The roster (`team/roster.yaml`, read by `packages/core/src/team/roster.ts`) carries `name`, `title`, `role`.
  `role` is a longer free line today; no field says "use it when".
- Hires travel as `Introduction` (`packages/core/src/hires/introduction.ts`, `oneLine` checks, 2 KB cap) and are
  kept as `HireRecord` in the office database and the relay `/hires` table (computer key writes, read key reads).
- The owner's other free-text setting, project names, is a server-side book (`ProjectNameSettings`) that publishes
  a bus message so open windows update. Descriptions follow the same shape.

## Decisions

1. **One field, `description`.** Plain text, 1 to 240 characters, one paragraph, same `oneLine`-style checks
   (no control characters, no `<` or `>`, no secret-looking text). Rendered as text, never markup. One field keeps
   the card short; "what it does" and "when to use it" are one sentence each by convention, not two columns.
2. **Three sources, one winner.** `resolveDescription(agent)` returns the first present of: owner's edit,
   introduction's description, shipped default (roster file text). The record also says which source won, so the
   page can show "Default", "From its creator" or "Edited by you" and offer **Use the default** only where one
   exists. Pure function in core, tested alone (Single Responsibility).
3. **Where edits live.** A small `agent_descriptions` book in the office database (agentId, text, editedAt),
   like `project_names`. `DescriptionSettings.edit(agentId, text)` validates, saves and publishes
   `agent_descriptions_changed` on the bus. Only a request with the office key can call it. Agents' notes and
   introductions cannot reach it, so an agent cannot rewrite its own description.
4. **Same on every computer.** When sharing is on, the office forwards each edit to the relay as
   `PUT /descriptions/:agentId` (computer key) with `editedAt`; `GET /descriptions?after=` (read key) returns
   changes. Merge rule: newest `editedAt` wins per agent; an empty text means "use the default" and is also
   stored with its time so a reset travels. Same pattern and same caps as `/hires` (at most 40 entries, 2 KB per
   request). Relay migration adds one table. With sharing off nothing is sent.
5. **Introduction.** `introductionSchema` gains optional `description`. Absent means "No description yet". An
   introduction that arrives for an agent already hired never changes an owner edit (rule 2 order covers it).
   The Hire card gets a Description field prefilled with the introduction's text; the card's saved choices
   include it as an owner edit, so pressing Hire with changed text records an edit.
6. **Shipped defaults.** One `description:` line per agent in the roster file, and one in each `team/agents/*.md`
   front matter already carries a similar `description` for helpers; a test checks that the eight roles'
   roster text equals the role list in the shared rules (guide) so threads and office never disagree. The owner's
   edits do **not** change the guide text (decision 7).
7. **Threads.** No new read path. Cloud and local threads keep learning the roles from the pasted rules block.
   A follow-up proposal may add a "Teammates you can ask for" section to the copy-this block, generated from
   hired teammates' descriptions; it is not part of this change.
8. **Extras and outside tools.** Extras (`agent-state`) take their role's resolved description. Outside-tool
   teammates read the roster like any other agent.
9. **The view.** `DetailsView` in the Board lists agents in team order. Editing state lives in the view (one open
   editor). Save calls the server route; the list updates from the bus message, so other open windows follow.

## How this follows SOLID

- `resolveDescription` only decides; `DescriptionSettings` only validates and stores; the relay route only moves
  records; `DetailsView` only draws (Single Responsibility).
- A new source of text means one more entry in the order list, not a change to callers (Open/Closed).
- The view depends on a small "descriptions" port, so it is tested with a fake (Dependency Inversion).

## Security

- Input is untrusted: same checks as introductions, 240 characters, plain text, secret-looking text refused with
  fixed words (never echoing the value).
- Edits need the office key; the server binds to localhost; the relay accepts writes from the computer key only,
  reads with the read key. Agents' cloud keys cannot write descriptions.
- Descriptions go to the owner's own relay only when sharing is on, like hires, and never to a model.
- The page renders text only; no links or markup are interpreted.

## Risks

- Two computers editing the same entry at once: newest edit wins; the other sees it on the next refresh.
- A description that drifts from what the agent really does: the page labels who wrote it and when; the office
  cannot check it.
- Guide and roster drift: covered by the equality test in decision 6.

## Open questions

All six sign-off points in the proposal; the recommended answers are assumed in the tasks.
