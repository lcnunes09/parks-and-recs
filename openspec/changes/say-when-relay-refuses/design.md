# Design: Say when the relay refuses your office

## Context

`RelayCollector.pollOnce` calls `fetchNotes`; `fetchFromRelay` throws `Error("relay answered 401")` on any non-2xx,
and the collector catches every error the same way (`ERROR_DELAY_MS`). The window learns about the Cloud crew
only once, in the snapshot (`cloudCrew: { on }`).

## Decisions

1. **A typed refusal.** `fetchFromRelay` throws `RelayRefusedError` for 401 and 403. Every other failure
   (network, timeout, 5xx, bad JSON) stays a plain error. So "refused" means "your key", nothing else.
2. **The collector owns the reading state.** `RelayCollector` gains `refused: boolean` and an optional
   `onRefusedChange(refused)` dep, called only when the value flips (refused after a `RelayRefusedError`,
   cleared after any page that parses). A plain error leaves it as it is, so a relay that is down does not
   clear or set it. Still `ERROR_DELAY_MS` between asks.
3. **connectRelay says it and publishes it.** On a flip, `say(...)` writes one log line and an optional
   `onCloudCrewChange()` dep runs. `RelayConnection` exposes `refused(): boolean`.
4. **Bus + live window.** New bus message `{ kind: "cloud_crew_changed" }`. `LiveWindowDeps` gains
   `relayRefused?: () => boolean`. The snapshot sends `cloudCrew: { on, refused? }` (`refused: true` only when
   it is), and on `cloud_crew_changed` the window gets `{ type: "cloud_crew", cloudCrew: { on, refused? } }`.
   Only a boolean crosses: no key, no URL, no status code.
5. **Web.** `CloudCrewFlag` gains optional `refused`. `parseMessage` reads it from the snapshot and the new
   `cloud_crew` message (booleans only); the store keeps it; `TeamList` shows "Read key refused. See
   docs/cloud-crew.md" when `on && refused`, ahead of "No cloud sessions right now".

## Risks / trade-offs

- The read key is only read at start, so the fix still needs `npm run office:restart`; the panel text points to
  the guide, which already says that.
- A relay that answers 401 for another reason (a bug) also shows as "refused". Acceptable: the fix is the same
  check.
