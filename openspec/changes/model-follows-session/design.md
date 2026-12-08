# Design: The model badge follows the model that is answering

## Where the model comes from today

`toEvent` copies `model` from the hook payload. Claude Code puts it only on the session-start payload, and
`factsAfter` in `packages/core/src/state/engine.ts` keeps `event.model ?? previous.model` for the rest of the
session, so a mid-session switch never reaches the office.

## Approach

The reporter already reads the session log for work tokens (`tallyLines`, `readUsage`). Each answer line in the
log carries `message.model`. We keep the model of the last counted answer.

| Layer | Change |
| --- | --- |
| `tally-log.ts` | `Tally` gains `latest?: string`: the model of the last answer counted in this read. Repeats of one answer do not move it. |
| `read-usage.ts` | The notes file keeps `latest` too (optional, so older notes files still read). `readUsage` returns `{ models, latest }`. |
| `reporter.ts` | `usageFor` passes `latest` into the note's `usage`. |
| `agent-event-schema.ts` | `usage.latest` is an optional model id (same pattern as other model names); anything else drops just that field. |
| `engine.ts` | When a note has `usage` for `part: "main"` and a `latest`, the session's model is `latest`. Helper parts (any other `part`) never change it. |

## Why this shape

- No new data leaves the log: only a model id, already validated by the same pattern as the start model.
- The rule stays in one place: the engine decides which model a session shows; hooks only report facts.
- Old reporters (no `latest`) and new ones mix safely, since the field is optional.

## Risks

- A log can name several models in one turn (a helper's lines live in their own log, so the main log is clean).
  The last counted answer wins.
- The cloud reporter is a bundled file that cloud environments pin by checksum, so the new reporter reaches
  cloud threads only after the bundle is republished.
