# Design: Find the Cloud crew

## Decisions

### 1. The flag
`startOffice` already knows whether `relaySettings(officeEnv)` found a relay. It passes `cloudCrew: { on }` to
the live window, which adds it to the snapshot. The page treats a missing flag (an older office) as "not set
up". Only a boolean crosses: no URL, no key.

### 2. The group
`TeamList` splits rows by `member.kind === "cloud"` (rows from `cloudCrewRows`). Cloud rows reuse the same row
component, so state, chip and click behave like everyone else's (Don't Repeat Yourself). The empty line comes
from the flag.

### 3. The camera
`CameraActions` gains `lookAt(point)`. The patio's centre comes from `cloud-crew.ts` (the desks' positions), so
the button and the desks can't disagree. The orbit target eases there over 0.6 s, or jumps at once with
reduced motion. The camera store exposes one `goToPatio()` used by the button, the heading and the rows.

### 4. Names
`CLOUD_NAMES` (eight names, none on the roster) lives next to `cloudCrewRows`. A session's name comes from a
hash of its agent id. If that name is taken by an earlier active session, it takes the next free one in the
list, so names stay stable and different. Past eight, names repeat with a number ("Nova 2"). The row title
becomes `name`, and the job-title slot shows the project (`JobTag` already draws "Name | role").

### 5. Restart
`office:restart` reuses the updater's `SystemService.restart()` and `LocalHealthCheck` (no new code paths to
the OS). It prints "The office is running again." or the health problem. On Windows via WSL it uses the same
systemd user service the installer set up.

## Risks / Trade-offs

- **A longer left column.** The group is folded with Team, and an empty group is one line.
