# Design: read pull request state for phases

## Context

- A feature row is built from thread sightings in `packages/core/src/work/` (`featuresFrom`), joined by project and
  feature name (the branch topic). After `seat-threads-by-role`, each phase is its own thread with a role.
- The server already runs background pollers with an injected clock and has `.env` for secrets.

## Decisions

1. **A small read-only port.** `PullRequestSource` in core: `list(repo) => PullRequestFact[]` where a fact is
   `{ repo, number, branch, state: "draft" | "open" | "merged" | "closed", checks: "pending" | "passing" | "failing" }`. Nothing else is kept: no title, body,
   author, comment or file (data minimisation; the same allow-list habit as the hooks). The server's adapter calls
   GitHub's REST API with `GET` only (`pulls` and the check-runs of each head), through the existing proxy-aware
   fetch. Core never imports the adapter (dependency inversion), so tests use a fake source.
2. **Which repositories.** This clone's own repository (from its git origin), plus the ones added on this computer (`GITHUB_REPOS` in `office.env`, written by `npm run office:github-repos`), plus an optional `github_repos` list in the team list (`team/roster.yaml`). Every name is validated as `owner/name`. The Control tower card shows which are read.
   Empty or missing means "not connected". Nothing is read outside the list.
3. **Token.** `GITHUB_READ_TOKEN` in `.env`, a fine-grained token with read-only access to pull requests, checks and
   metadata for the listed repositories. It is never logged, never sent to the browser and never committed. The
   office fails closed: no token, or a token that is refused, means "not connected".
4. **Polling.** One poll about every 60 seconds, doubling up to 10 minutes while nothing changes, and honouring the
   rate-limit headers. The last good answer is kept in memory with its time; after 3 failures it is marked old and
   no new warnings come from it.
5. **From facts to a phase.** A pure function `phaseOfFeature(facts, threads)` returns, for each feature, the phase
   the pull request says it is in and the role that goes next: draft or open and checks pending → build still going;
   open build pull request, no review thread → review needed (Reviewer); a review thread has finished and no QA thread on a full-chain
   feature → QA needed (QA tester); an open spec pull request waits for the owner, never for a Reviewer; merged → release step (Release keeper). The feature's chain (full or quick fix)
   comes from the thread roles seen so far (a Quick fix thread means the short chain), so a quick fix never asks for QA.
6. **Approval from the merge.** `approvedStages(facts, rows)` marks a row's step approved when the pull request on
   its branch has `state: "merged"`; `featuresFrom` merges these with the stored owner taps, so the existing
   "ready for the next step" logic is unchanged. A pull request that is `open` or `closed` approves nothing. With
   no fresh facts, a step with a pull request keeps its pull request badge link and nothing else (the owner merges on GitHub): no Approve button and no extra text, and the step moves on again when GitHub can be read. An Approve button shows only on a step with no pull request, where the office can record the owner's approval (the screen is `name-the-ask-in-needs-you`, PR 253).
7. **The warning.** A feature carries `nextNeeded: { role, since } | undefined`. It is set only when the facts are
   fresh, the phase is finished and no live thread on that feature holds the role. The panel shows the work as "Waiting N min for a <Role>" (the wording
   of `seat-threads-by-role`); no Needs-you item is added. It clears when a thread with the role appears.
8. **Why polling and not webhooks.** The office runs on a computer behind a home network and binds to localhost.
   A webhook needs a public address, which is more to secure. Polling needs only outbound requests.
9. **Same picture on every computer.** The facts are read by the one office server and shared like other state; two
   computers that see the same facts and notes show the same warnings.

## Security

Read-only token, minimum scope, kept in `.env`. Only the fields listed above are stored. Pull request text is never
read, so nothing it contains can reach the office or steer it. The repositories list is the only thing that decides
what is read.

## Risks

- Rate limits: one list call and one check call per open pull request each minute is far under the hourly allowance
  for a few repositories; the back-off covers a busy day.
- A pull request on a branch whose topic does not match a feature name shows as its own feature. The starter's rule
  to name branches `<type>/<topic>` for every thread of a feature keeps them together.
