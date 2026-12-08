## 1. Signed reporter (test first)

- [x] 1.1 Signing module: create key (0600), sign manifest, verify; fails closed on bad signature, wrong hash, old number
- [x] 1.2 Publish script: build, sign, put bundle then current note; never prints key
- [x] 1.3 Relay: `PUT/GET /reporter/current`; rejects unknown hash and non-increasing number; keeps old routes
- [x] 1.4 New stable setup line from address and public key; test by running it against a fake relay (genuine, forged, old, unreachable)
- [x] 1.5 Session-start refresh in the reporter, bounded by a short timeout, never throws or prints
- [x] 1.6 `reporterBuild` field: core allow-list, relay stamp, tests that other new fields are rejected

## 2. Know the facts

- [x] 2.1 Relay `build` stamp on `/health` and deploy argument
- [x] 2.2 Fact gatherers behind ports: code behind, release behind, unreleased, relay behind, reporter behind, cloud reporter seen
- [x] 2.3 Save the clone path on update

## 3. Status

- [x] 3.1 Pure `updateStatus` with the fixed action order and "not known yet"
- [x] 3.2 Expose the status read-only (`GET /update-status`, office key); no UI yet. The live window message waits for the screens.

## 4. Automatic mode

- [x] 4.1 Setting and `office:auto-update on|off`
- [x] 4.2 Scheduler: on start, every 6 hours, after wake; cheap and jittered
- [x] 4.3 Apply path: fast-forward only, guards, quiet-time restart, retries then stop
- [x] 4.4 History file (30 days, fixed phrases only)
- [x] 4.5 Test that no output, state or history line contains a key or account detail

## 5. Docs and hand-off

- [x] 5.1 Update install and cloud-crew docs: one-time paste, then never
- [x] 5.2 Migration note: replace the old line once; both keep working until then
- [ ] 5.3 UX designer check of the status wording and place before any screen is built
