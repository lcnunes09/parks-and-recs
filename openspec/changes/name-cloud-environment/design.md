# Design: Name the cloud environment

## Context

Cloud sessions report through `reportFromTheCloud` in `packages/hooks/src/reporter.ts`, which always sets
`runsIn: "cloud"` and sends the note to the relay. Notes already carry an optional `device` label (validated
by `isDeviceName` in core) for your own computers.

I checked what a cloud session's environment contains (2026-12-05). There is no environment name: only
`CLAUDE_CODE_REMOTE_ENVIRONMENT_TYPE=cloud_default`, which is the same for every environment. The start hint is
`CLAUDE_CODE_ENTRYPOINT`, which read `remote_projects` in a Claude project thread. It is not documented.

## Decisions

1. **A new `cloudEnv` field, not `device`.** Reusing `device` would make two cloud sessions in different
   environments look like "busy on two computers", which is a different rule. A separate optional field keeps
   that rule untouched. It is checked with `isDeviceName`, so the same length and character limits apply.
2. **You set the name.** The office can't learn it any other way, and a setting next to `OFFICE_RELAY_URL` is
   one line per environment.
3. **`startedFrom` is the start code itself.** The reporter copies `CLAUDE_CODE_ENTRYPOINT` only when it matches
   `^[a-z0-9_-]{1,32}$`, a code and never free text, so nothing personal can travel in it. The page has a
   small table of words (today `remote_projects` → "A Claude project") and shows any other code as it is. That
   way a new surface is visible the first time it appears, and adding words is a one-line change.
4. **Only the cloud path reads them.** Sessions on your computers send neither field.

## Risks

- `CLAUDE_CODE_ENTRYPOINT` may change. Then the line shows the new code or disappears, which the spec allows.
- The phone app and the website may share one code, so the card can't always tell them apart.
- I also looked at the session's record on Claude's side (2026-12-05): it names the surface and the computer
  linked for folder access, not the device you typed on, and hooks can't read it anyway.
- The value she types could be private. It is only sent to her own relay and office, like the computer name.
