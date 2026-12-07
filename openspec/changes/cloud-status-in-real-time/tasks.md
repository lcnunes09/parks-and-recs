## 1. The last word gets out (hooks)

- [x] 1.1 `outsideSettings` and `projectSettings`: Stop and SessionEnd run in the foreground (no `async`), other hooks stay async; running `cloud-hooks.ts` again updates an existing settings file, test first
- [x] 1.2 `localIsoWithOffset` stamps milliseconds; old notes without them still parse, test first

## 2. Status you can trust (core)

- [x] 2.1 Same-moment tie-break in `applyEvent`: an ending note is not undone by a tool note, test first (incl. replay and `statusInputs` agree)
- [x] 2.2 Cloud quiet period: calling_tool goes idle after 10 minutes for cloud sessions, 30 on your computers, test first
- [x] 2.3 Update docs/cloud-crew.md: what "idle" means for a silent cloud thread

## 3. Part 2: the open line

- [ ] 3.1 Relay: `GET /listen` with the read key upgrades to a hibernating WebSocket; wrong key refused; `add` sends `{seq}` wake-ups to listeners; pings auto-answered, test first
- [ ] 3.2 Office: listener opens the line with the key in the header, asks on wake-ups (250 ms gather), safety ask every 5 minutes, test first
- [ ] 3.3 Office: line down or 404 falls back to today's asking and reconnects with backoff up to 60 s, test first
- [ ] 3.4 docs/cloud-crew.md: run `npm run deploy` in apps/relay once; how to tell the line is up

## 4. Check

- [ ] 4.1 (You) After a cloud thread answers, Sam shows Replied within seconds and never "working" with no thread running
- [ ] 4.2 (You) After the relay deploy, a new cloud thread shows thinking within about a second
