# Tasks

## 1. Facts and phases (core, pure)

- [ ] 1.1 Failing tests: a pull request fact to the phase and the next role, for the full chain and the quick-fix chain
- [ ] 1.2 Add `PullRequestFact`, the `PullRequestSource` port and `phaseOfFeature`
- [ ] 1.3 Failing tests, then code: `nextNeeded` on a feature; it clears when a thread with the role appears; no warning from old or missing facts

- [ ] 1.4 Failing tests, then code: a merged pull request approves its step; open or closed approves nothing; no facts means taps only

## 2. Reading GitHub (server)

- [ ] 2.1 Failing tests with a fake GitHub: only listed repositories are read; only `GET`; only the allowed fields are kept; a refused token means "not connected"
- [ ] 2.2 The reader, the polling with back-off and the old-facts mark; `github_repos` in the team list; `GITHUB_READ_TOKEN` in `.env.example` (no real value)

## 3. Screens

- [ ] 3.1 Hide the Approve button for a step with a pull request (the layout is approved); owner approves, on the prototype, the "nobody yet" line on the feature row, the "GitHub not connected" note and the Needs-you item; then build them with a design check

## 4. Docs and check

- [ ] 4.1 `docs/`: how to make the read-only token and list the repositories
- [ ] 4.2 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
