# Tasks

## 1. Checks before code

- [ ] 1.1 Confirm which settings carry into cloud sessions (committed project hooks, plugins) and whether network secrets reach a Worker host; record the answer and links in the design (verify: one real cloud session reports to a test relay)
- [x] 1.2 Check Cloudflare Workers free-plan limits for requests and Durable Objects; set the poll interval to stay under a third of them (verify: numbers and date in the design)

## 2. The relay

- [x] 2.1 Test then build the mailbox: add, list after a cursor, 24 h and 5,000-note limits (verify: "Old notes go")
- [x] 2.2 Test then add the write and read keys with constant-time checks and the activity rules (verify: "Wrong key", rule tests)
- [ ] 2.3 Deploy guide and `wrangler` config (owner signs off on the dependency; verify: owner deploys and the health check answers)

## 3. Reporting and collecting

- [x] 3.1 Test then let the reporter post to the relay in cloud sessions, never blocking (verify: "A cloud thread starts working", "Relay down")
- [x] 3.2 Test then add the office's relay collector with back-off, feeding the normal activity path (verify: "Live within seconds", "No relay")
- [ ] 3.3 Committed hooks or plugin for repositories, from task 1.1 (verify: a cloud thread in this repository shows in the office)
  - Built for this repository (`.claude/settings.json`, cloud-only tag); waiting on the owner's real cloud thread to tick.

## 4. The room

- [x] 4.1 Test then give active cloud sessions Cloud crew desks and the quiet timeout (verify: "Gone quiet")
- [x] 4.2 Draw the Cloud crew corner and the "In the cloud" chip; add it to the prototype and design check (verify: "A thread on your phone" in a browser test)

## 5. Docs

- [ ] 5.1 Write `docs/cloud-crew.md`: create the relay, the two keys, the cloud environment (allowed host, network secret), connect a repository, rotate keys (verify: owner follows it end to end)
