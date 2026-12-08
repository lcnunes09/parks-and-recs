# Proposal: Rosa can publish a release for any project

## Why

Releases are the one step that always waits for you. The code is merged, the checks are green, the notes are
written, and then nothing happens until you have a free minute to open GitHub. You want Rosa, the Release keeper,
to be able to finish that step for you when you are busy, in **any** project you own, not only this one.

The limit you set is the point of the whole idea: **Rosa may add a tag and publish a release with notes. She may
not merge pull requests, change code, or touch branches.** This proposal is about making that limit real, not just
a promise in her instructions.

## What changes

- **Rosa can publish a release.** She picks the version, builds the notes, adds the tag and publishes the release on
  GitHub, for any project you have connected to her. Nothing else.
- **You stay in charge of each release.** By default Rosa asks first, with a **Release** card in Needs you that
  shows the project, the version, the notes, what is included, and the result of her checks. You press **Release**
  (or **Not now**). If you ask her in a thread to release a named version, that request is your OK for that one
  release, so you do not have to press anything when you are away.
- **She checks before she acts.** The project's main line must be green, nothing you told her must go in first may
  be waiting, there must be changes since the last release, and the version must be new. If any answer is "no" or
  "I cannot tell", she stops and says why. She never guesses.
- **The limit is enforced by GitHub, not only by Rosa.** Each project gets a separate GitHub identity for Rosa that
  you grant per project. Section "How access is limited" below says honestly what that identity can and cannot be
  stopped from doing.
- **Cheapest model.** Rosa already runs on Haiku 5.5; releasing stays there. It is a short, mechanical job and you
  read the notes before they go out.
- **You can see it.** Rosa walks to the release board at her desk when she is checking or releasing, shows
  "waiting for you" while a card is open, and shows the release link when done. The Control tower lists each
  project she may release and when she last did.
- **Safe fallback.** When she cannot be sure, she releases nothing and hands you ready notes instead (a saved draft
  on GitHub where she can, otherwise text to paste), with the reason.

## How access is limited (what we checked)

GitHub has **no separate permission for tags or releases**. Both the GitHub App permission list and the
fine-grained token list put them under **Contents: write**, the same permission that also allows pushing code,
creating and deleting branches and tags, and merging. (Source: GitHub's "Permissions required for GitHub Apps"
page, read 2026-12-08; the fine-grained token page could not be read in full, so the first build confirms the
exact mapping with a real call.) So the permission alone cannot give you "tags and releases only". The limit comes from three walls together:

| Wall | What it stops | Who sets it |
| --- | --- | --- |
| **1. Rosa's own GitHub identity** (a GitHub App you own, installed only on the projects you pick, with Contents write, read-only for everything else) | Everything outside Contents: no settings, no pull-request comments, no workflow changes. Dropping the app from a project ends her access there at once | You, once per project |
| **2. A branch rule on each project** (the project's main line needs a pull request and Rosa's identity is **not** on the bypass list) | Pushing code or merging to the main line, even though her permission technically allows it | You, once per project; the office checks it and refuses to release in a project where the rule is missing |
| **3. The office hands Rosa only two actions** (read the project's state; publish a release) | Anything else, because she cannot ask for it | The office, always |

Honest limits you should know:

- A personal access token is **not** a good choice: it acts as **you**, so a branch rule that exempts the owner
  would not stop it. A separate app identity can be held to the rule.
- With wall 2 in place, Rosa could still create a new side branch or delete a tag in theory. Wall 3 means she has no
  way to ask for it, and a second rule (only you may create or delete tags other than through a release) can close
  that too. The first build tests what her identity is refused and reports the result in plain words.
- **Publishing a release can start the project's own automation** (this project builds and attaches a package;
  another may publish to a package store). Rosa tells you which, from the project's workflow files, on the card. She
  cannot undo it.
- A published release is partly one-way. Others may see or download it. Rosa never deletes or edits a release; you
  can, in GitHub.
- A project without wall 1 and wall 2 is not "connected". Rosa still drafts the notes and version for it (the safe
  fallback), but never publishes.

## Out of scope

- Merging, closing or approving pull requests, changing code, branches, settings or secrets (never, in any project).
- Writing the notes' content from private messages or code: notes come from merged pull request titles and
  descriptions, which are already public in the project.
- Deleting or editing a release or tag after it exists.
- Setting up the GitHub app and branch rule for you. We write the steps and a checker; you click the buttons in GitHub.
- Screens. The release card, release board and Control tower line need the UX designer's prototype and design check
  first. This pull request draws none.

## Decisions for you

1. **How you approve.** Recommended: a Release card by default, and your request in a thread counts as the OK for that
   one version. Alternative: a standing OK per project (Rosa releases whenever the checks pass). Offered later as an
   opt-in per project, off by default, capped to patch-sized bumps; not in the first build.
2. **Which identity.** Recommended: one GitHub App owned by you, installed per project. Alternative: a fine-grained
   token per project (simpler to create, but acts as you and expires within a year). Not recommended.
3. **If a project lacks the branch rule.** Recommended: Rosa refuses to publish there and gives you notes and a
   one-line how-to. Alternative: publish anyway with a warning. Not recommended, because it breaks your limit.
4. **What "must go in first" means.** Recommended: a pull request is a blocker if you named it in the ask, or it
   carries the label `release-blocker`. Alternative: any open pull request blocks. Too strict for projects that
   always have some open.
5. **Where the key lives.** Recommended: only on the computer that runs the office server (never in a repository, a
   note, a chat or a cloud environment). If that computer is off, the release waits and Rosa says so.
6. **Fallback when unsure.** Recommended: prepare a draft release on GitHub (it creates no tag and publishes nothing
   until you press Publish there) and tell you why she stopped.
7. **Her sign-off list.** Recommended: remove "merge to main" from Rosa's list; keep "publish a release" as the one
   thing that needs your OK (your request or the card).

## Sign-off points

1. **This proposal** (merging the spec pull request).
2. **Per project:** you install the app, add the branch rule and add the project to Rosa's list. Nothing is released
   in a project you have not done this for.
3. **Screens** get the UX designer's prototype and design check before any screen code.

## Capabilities

### New Capabilities

- `release-management`: asking for, approving, checking, publishing and showing a release, within a hard limit.

### Modified Capabilities

None. Rosa's sign-off list in the team file changes with the build (design).

## Impact

- `apps/server`: the release door (two actions only), the checks, the Release card, an audit trail of what Rosa did.
- `packages/core`: the release request, the checks and the notes builder.
- `team/`: Rosa's definition and sign-off list; a per-project release recipe kept in the office, not in the project.
- `apps/web`: release board, card and Control tower line. Prototype and design check first.
- Docs: the per-project setup steps (app, branch rule, add the project) and a checker command.
