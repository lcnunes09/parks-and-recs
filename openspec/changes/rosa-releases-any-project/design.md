# Design: Rosa can publish a release for any project

## Context

Product goal is in `proposal.md`. This is the technical part. Why this shape: the owner's rule is "tags and releases
only, never merge". An instruction in Rosa's prompt is not a control, because a prompt can be misread or tricked.
So the rule is built into what the program lets her ask for, and again into what GitHub lets her identity do.

## What GitHub can and cannot restrict (checked 2026-12-08)

| Fact | Source / status |
| --- | --- |
| There is no "tags" or "releases" permission. Create a release, create a ref and create a tag object all sit under repository **Contents**; creating a release or ref also lists **Workflows**. | GitHub Apps permission table: read. Fine-grained token table: not read in full, the build confirms with real calls (the response header `X-Accepted-GitHub-Permissions` names what a call needs). |
| Contents write also allows merging a pull request or branch, writing files, and updating or deleting refs. | Same table. |
| Rulesets can restrict who creates, updates or deletes branches and tags, and can require a pull request. Bypass actors can include repository admins, roles, teams and GitHub Apps. | Rulesets docs. |
| A fine-grained token acts as its owner. If the owner can bypass a rule, so can the token. | Follows from the above; the build proves it with a test push. |
| A draft release is created without publishing; with a new tag it creates the tag only when published. | Releases docs (tag-on-publish behaviour re-checked in task 1.2). |
| Publishing a release fires the project's `release` workflows, which run with the project's own permissions. | Seen in this repository's own release workflow. |

Trade-off, in plain words: "Contents write" is the smallest permission that can publish a release, and it is bigger
than the job. The job is made small by the two outer walls (identity, rule) plus the narrow door in the office.

## Decisions (with the reason)

1. **Identity: one GitHub App owned by the owner.** Own identity, installable per repository, short-lived tokens
   (about an hour) minted on demand, no expiry to forget, and rules can treat it differently from the owner. A
   fine-grained token is the fallback only.
2. **Permissions asked:** Contents write, Metadata read, Pull requests read, Checks read, Commit statuses read,
   Actions read (to see what a release will start). Nothing else. Workflows write is **not** requested; if GitHub
   needs it for a release, the build records that and the owner decides (task 1.2).
3. **Where the credential lives:** the office server's environment on the owner's computer (`.env`, never
   committed, never in a note or a cloud environment). The relay never sees it. The server binds to localhost
   and checks `OFFICE_TOKEN` as for every route.
4. **The release door:** a small module `release-door` in `apps/server` with exactly two verbs, `inspect(repo)`
   (read-only) and `publish(repo, version, sha, notes, approval)`. It builds the GitHub calls itself; Rosa sends data,
   never a URL or a method. Fixed allow-list of GitHub calls: read repo, refs, checks, pulls, releases; create release
   (target = approved sha). Anything else is not callable. It is the one place a security review needs to read.
5. **Release is created with a target sha, never a branch name,** so the tag lands on the commit the owner approved.
   If the default branch moved, `publish` refuses (the "main moves" scenario).
6. **Approval record:** `{repo, version, sha, notesHash, approvedBy: "owner", via: "card" | "thread", at}`. Only the
   Needs-you press route and the owner's own thread message (a `trust=principal` message) can write it; a note or
   another agent's message cannot. Fail closed: no record, no publish.
7. **Connected check (`inspect`)**: reads the repository's rules and the app's installation, passes only if the default
   branch requires a pull request and the app is not a bypass actor, and the app's installation lists this
   repository. A short TTL cache (5 minutes) is used for display, never for publishing.
8. **Checks:** required checks green on the exact sha; blockers = pull requests the owner named in the ask, or
   labelled `release-blocker`; commits since the last tag; new, well-formed version (detected from the last tags,
   default `vMAJOR.MINOR.PATCH`); notes non-empty and passed through the existing secret-pattern scan
   (`install-secret-scanner`).
9. **Notes:** built from merged pull request titles and bodies since the last tag (read with the app's read access),
   sorted by Conventional Commit type, by Haiku 5.5 within her work-token budget (not the fun wallet). The owner can
   edit before pressing Release.
10. **Version proposal:** suggest from the kinds of change (fix = patch, feat = minor, breaking = major, noted as a
    suggestion); the owner's request overrides.
11. **Per-project recipe** lives in the office (`team/projects/<project>/release-keeper.md` where the project is this
    one; for other projects in the office's own data folder), never written into the other project's repository.
12. **Fallback:** on any unanswered check, `publish` is not called; if the app can, `draft` is created (draft release
    with the notes and no tag) and the Needs-you card carries the reason and the draft link.
13. **Model:** Rosa's role stays `claude-haiku-5-5` (already approved). Sign-off list changes from
    `[merge-to-main, publish-release]` to `[publish-release]`; her definition drops "ask before merging to main".
14. **Audit:** every `inspect` and `publish` is appended to a local history table (time, repo, version, sha, approval,
    result). No tokens, no note bodies.
15. **Automation warning:** `inspect` lists workflows in the repository that run on `release` events; their names are
    shown on the card. The office does not judge what they do.
16. **Immutable releases:** if the project has them on, say so on the card ("this version can never be reused").
17. **Offline:** release requests are held in the server's queue; the card says "waiting for your computer" in the
    office on other computers.

## SOLID, in plain language

- One job per piece: the door only talks to GitHub, the checks only decide, the notes builder only writes text, the card
  only asks.
- New projects need data (a name, an installation), not new code.
- The checks are a list of small functions, so a new rule is added without editing the old ones.
- The door is an interface, so tests use a fake GitHub and never touch the real one.

## Risks

| Risk | Answer |
| --- | --- |
| Rosa's app is stolen | Access ends per project by removing the installation; tokens last about an hour; the key sits only on the computer. |
| Contents write is bigger than the job | The rule on the main line, the narrow door, and a test that proves what is refused. |
| A release starts harmful automation | Shown on the card; the owner decides; Rosa has no workflow-changing access. |
| Notes leak something | Built from public pull request text, scanned, edited by the owner before release. |

## Build notes (part 1: the door and the flow, no screens)

- Code lives in `apps/server/src/release/`: `release-door.ts` (two verbs), `checks.ts` (one small function per check),
  `approval.ts` (the only writer of approvals), `github-api.ts` (the real GitHub, through a fixed allow-list of calls),
  `release-desk.ts` (cards, held notes, edit, check again), `releases.ts` (what the office shows), `history.ts`.
- **Where the owner's press comes from.** An HTTP route cannot prove who pressed, so there is none for Release. The
  press arrives only as a message from an authenticated office window (like answering an approval). `POST /releases`
  only opens a card.
- **Thread approval is not wired.** `ApprovalLedger.approveFromThread` exists and refuses anyone but a principal
  speaker, but the office's hooks send no message text, so the office cannot see who spoke. Until the owner decides
  how to carry that (for example the thread pressing the card on her behalf is not enough), a request in a thread
  opens the card and the owner presses Release.
- **Unconfirmed until task 1.2 (needs a real App):** whether Workflows write is needed; whether the rule list is
  readable with the permissions given (if not, the office treats the App as able to skip the rule and says so, which
  fails closed); where GitHub reports immutable releases (shown as off for now).
- Settings (`office.env`): `ROSA_GITHUB_APP_ID`, `ROSA_GITHUB_APP_KEY_FILE`, `ROSA_RELEASE_REPOS`. Steps in
  `docs/release-setup.md`.
