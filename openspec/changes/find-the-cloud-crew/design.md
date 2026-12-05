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

## Risks / Trade-offs

- **A longer left column.** The group is folded with Team, and an empty group is one line.
