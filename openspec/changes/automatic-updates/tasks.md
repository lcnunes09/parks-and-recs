## 1. Signed reporter (test first)

- [ ] 1.1 Signing module: create key (0600), sign manifest, verify; fails closed on bad signature, wrong hash, old number
- [ ] 1.2 Publish script: build, sign, put bundle then current note; never prints key
- [ ] 1.3 Relay: `PUT/GET /reporter/current`; rejects unknown hash and non-increasing number; keeps old routes
- [ ] 1.4 New stable setup line from address and public key; test by running it against a fake relay (genuine, forged, old, unreachable)
- [ ] 1.5 Session-start refresh in the reporter, bounded by a short timeout, never throws or prints
- [ ] 1.6 `reporterBuild` field: core allow-list, relay stamp, tests that other new fields are rejected

## 2. Know the facts

- [ ] 2.1 Relay `build` stamp on `/health` and deploy argument
- [ ] 2.2 Fact gatherers behind ports: code behind, release behind, unreleased, relay behind, reporter behind, cloud reporter seen
- [ ] 2.3 Save the clone path on update

## 3. Status

- [ ] 3.1 Pure `updateStatus` with the fixed action order and "not known yet"
- [ ] 3.2 Expose the status on the office state channel (read-only); no UI yet

## 4. Automatic mode

- [ ] 4.1 Setting and `office:auto-update on|off`
- [ ] 4.2 Scheduler: on start, every 6 hours, after wake; cheap and jittered
- [ ] 4.3 Apply path: fast-forward only, guards, quiet-time restart, retries then stop
- [ ] 4.4 History file (30 days, fixed phrases only)
- [ ] 4.5 Test that no output, state or history line contains a key or account detail

## 5. Docs and hand-off

- [ ] 5.1 Update install and cloud-crew docs: one-time paste, then never
- [ ] 5.2 Migration note: replace the old line once; both keep working until then
- [x] 5.3 UX designer check of the status wording and place before any screen is built (drawn in section 7 of the Team Area Threads design page; spec updated to match; owner approved the design on 2026-12-08, with the switch per computer)
