## 1. Server

- [x] 1.1 `fetchFromRelay`: 401/403 throws `RelayRefusedError`, other failures stay plain errors, test first
- [x] 1.2 `RelayCollector`: `refused` flips on a refusal and back on the next good page, `onRefusedChange` only on a flip, a plain error leaves it, test first
- [x] 1.3 `connectRelay`: one log line per flip, `refused()`, `onCloudCrewChange`, test first
- [x] 1.4 Live window: snapshot carries `refused`, `cloud_crew_changed` sends `cloud_crew` to open windows, test first; wire it in `office.ts`

## 2. Window

- [x] 2.1 `parseMessage` reads `refused` from the snapshot and `cloud_crew`; the store keeps it, test first
- [x] 2.2 Team shows "Read key refused. See docs/cloud-crew.md", test first
- [x] 2.3 docs/cloud-crew.md: what the message means and how to fix it

## 3. Check

- [ ] 3.1 (You) With the wrong read key the panel says so; after fixing the key and restarting, it shows the crew
