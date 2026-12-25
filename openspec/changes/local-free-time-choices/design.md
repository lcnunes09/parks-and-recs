# Design

Technical notes. Product wording lives in the proposal and spec.

## Where today

Office life runs in the browser page (`packages/core/src/life`: `choose.ts` weighted spot choice, `moves.ts`,
`spots.ts`, `needs.ts`). It sends nothing to the server and uses no tokens. A model call can only come from the
server, so a choice is an asynchronous *suggestion* the page picks up, never something the page waits on.

## Approach

1. **Choice request (server).** A free agent's page asks for a suggestion over the existing office socket
   (`choice_wanted` with agent id, needs, mood and the *menu of currently possible entries* computed by core).
   The server queues it (one at a time), builds the prompt from the roster persona, needs, mood, time of day and
   the menu, and asks the local writer for a JSON answer `{ "pick": "<menu id>" }` (JSON-schema constrained when the
   service supports it).
2. **Menu is data, built by core.** `buildMenu(state)` returns entries `{ id, spot, activity, label }` from the
   existing spots table, minus spots without a free seat and minus chat when no teammate is free. Only ids are
   sent back. `validatePick(menu, answer)` accepts an id that is in *that* menu; anything else is `undefined`.
   The model's answer is never interpreted as text, a path, a command or a URL: only a table lookup.
3. **Page applies it.** The server replies `choice_made { agent, pick }` (or nothing). The page's `choose.ts`
   treats a valid pick as one extra input: urgent needs still override (the same urgency rule as today), otherwise
   the pick is used; no reply within the wait (default 2 s) means the dice decide, with no visible delay. Work
   arriving cancels the break exactly as today.
4. **Record.** Each pick is appended to the event log as `free_choice` (agent, pick id, place, time, `source: local`)
   for the card line and the "Last choices" list. No prompt text and no model answer text is stored beyond the id.
5. **Settings.** A second per-computer switch stored with the Local fun switch; the server refuses
   `choice_wanted` when it is off or Local fun is off or the probe says not available.
6. **Chat variety.** Meetings between free agents use the same `ChooseWriter`; nothing new beyond the existing
   Local fun limits.

## Trade-offs in plain language

- Suggestion, not command: the page keeps living on its own and the model can be late or wrong without anything
  visible going wrong.
- Menu ids instead of free text: the model cannot create anything, and a weak model cannot confuse the office. It
  also makes every scenario testable with a fake model.
- The local model sees needs and mood only, not what the agent is working on.

## SOLID notes

Core owns menu building and validation (pure, no I/O); the server owns the call (one reason to change); the page
owns movement. The model sits behind the existing `Writer` seam, so it can be swapped or faked.

## Security

The model's output is parsed as an id and looked up in a table built from the current state; unknown ids are
discarded. The request holds no project names, file names, prompts or replies. The choice event is rate limited and
accepted only from the office page on this computer. A choice cannot call any tool because the office exposes none.

## Risks

- Menu entries that need an animation the office does not have (for example "read"). The first menu uses only
  entries the office can already show; any new prop or animation is a separate drawing.
- The model may favour the same choice repeatedly: the prompt includes the last three choices and the dice still
  get a small chance to override (a tunable constant), so the office never looks scripted.
