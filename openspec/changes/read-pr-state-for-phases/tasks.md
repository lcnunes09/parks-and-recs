# Tasks

## 1. Facts and phases (core, pure)

- [ ] 1.1 Failing tests: a pull request fact (no review state) to the phase and the next role, for the full chain and the quick-fix chain
- [ ] 1.2 Add `PullRequestFact`, the `PullRequestSource` port and `phaseOfFeature`
- [ ] 1.3 Failing tests, then code: `nextNeeded` on a feature, shown as "Waiting N min for a <Role>"; it clears when a thread with the role appears; no wording from old or missing facts; an open spec pull request waits for the owner, not a Reviewer

- [x] 1.4 Failing tests, then code: a merged pull request approves its step; open or closed approves nothing; no facts means a step with a pull request keeps only its link (no Approve, no extra text)

## 2. Reading GitHub (server)

- [x] 2.1 Failing tests with a fake GitHub: only listed repositories are read; only `GET`; only the allowed fields are kept; a refused token means "not connected"
- [x] 2.2 The reader, the polling with back-off and the old-facts mark; `github_repos` in the team list; `GITHUB_READ_TOKEN` in `.env.example` (no real value)

## 3. Screens

- [ ] 3.1 Show the waiting wording of `seat-threads-by-role` for a finished phase with nobody on the next one (no Needs-you item, no new note); an Approve button only on a step with no pull request, never on one with a pull request

## 4. Docs and check

- [x] 4.1 `docs/`: how to make the read-only token and list the repositories
- [x] 4.3 The clone's own repository is read from its git origin; others are added with `npm run office:github-repos`; the Control tower shows which repositories are read
- [x] 4.4 `npm run office:github-repos` with no argument finds the repositories kept in ~/dev (or `--root` folders, one level down) from each git config's origin, asks, then saves; the Control tower names those found but not read
- [ ] 4.2 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
