## 1. Move life's code

- [x] 1.1 Move the life reducers and work-line rules from the web into core, tests moving with them, no behaviour change

## 2. The office runs life (one computer)

- [x] 2.1 Test first: `LifeHost` ticks on wall-clock seconds, applies timestamped inputs in order, same seed gives the same world
- [x] 2.2 Test first: checkpoints and replay for a late input; replay from midnight on start ("After an update", "Away for an hour")
- [x] 2.3 Test first: snapshot and per-tick `life` messages; validated `walk` message ("You walk")
- [x] 2.4 Test first: the office keeps today's chat, makes work and life lines, sends the newest 100 on connect ("A reload keeps the chat")
- [x] 2.5 Test first: the office asks the fun desk for meeting and invite lines itself; the office ignores a page asking ("The page cannot ask")

## 3. The page shows the office's life

- [x] 3.1 Test first: the page draws frames from the office and smooths walking; reduced motion shows the newest frame; the page stops sending `banter` and shows the office's chat
- [x] 3.2 e2e: "A refresh" and "Two tabs"; design shots unchanged

## 4. The same day on every computer

- [x] 4.1 Relay: shared seed (read key), `walk` and `said` notes (computer key), test first
- [x] 4.2 Test first: two hosts fed the same notes in different arrival orders end with the same world ("Two computers", "Back from sleep")
- [x] 4.3a Test first: with sharing on, the office plays the day from the relay's seed, and falls back to its own seed (saying so) when the relay cannot answer
- [ ] 4.3b Test first: the office sends its walks and lines, plays other computers' notes; only the office with the fun key asks; shared lines are re-checked and attach to the same meeting ("One key, two screens")
- [ ] 4.4 Docs: what is shared, and keeping both computers on the same release

## 5. Check

- [ ] 5.1 (You) Refresh the office and open it on both computers: the same people at the same spots, and the chat stays
