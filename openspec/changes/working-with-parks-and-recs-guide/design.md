# Design

## What exists, and what this reuses

| Topic | Already in the repository | Used how |
| --- | --- | --- |
| Role tags, the two first lines, title rules | `docs/thread-seating.md` | The guide links it; the roles table is not copied |
| Cloud environment setup, the project block, fixes | `docs/cloud-project-setup.md` | Stays the environment-setup page; its "Part 2" block is replaced by a link to the new copy-this block, so the rules exist once |
| Shared rules list | `STANDING_RULES` and `rulesToPaste()` in `packages/core/src/connections/rows.ts`; refreshed on every computer by `parks-update` | Stays the single source; the guide's block is generated from it and a test compares them (same pattern as the cloud guide's bullet list) |
| Releases | `docs/release-setup.md`, reporter `release-request` / `status` commands (`packages/hooks/src/release-ask.ts`) | The guide describes the project's side and links the owner's setup page |
| New agents | change `new-agents-join-office`, relay `POST /hires`, hire card | The guide explains it; no new mechanism |
| Process | `CLAUDE.md`, `CONTRIBUTING.md`, change `standing-review-qa-rule` | The guide generalises them for any project |
| Command line standard | The reference project's `scripts/next-game` (one bash tool, `usage()` help, `help_cmd` per command with an example, `WARNING:` lines, bats tests that fail on a missing or unwarned command, a docs table) | Described in the guide as a pattern, without depending on that project |

The gap found earlier is real: the shared list has no release line. This change adds it.

## Files

- `docs/working-with-parks-and-recs.md`: the guide (page order below).
- `docs/project-kit/SKILL.md`: the skill template (see handoff options).
- `packages/core/src/guide/version.ts`: `GUIDE_VERSION` (an integer) and `GUIDE_CHANGES` (version, summary, what a project does). Pure data, no I/O.
- `README.md`: rewritten top section.
- The three new rules are added to `STANDING_RULES`.

## The guide's page order

1. **Copy this** (block, version line). 2. **Already have instructions?** (adoption procedure). 3. **How the office
works** (what it sees and never sees, one teammate per role, agents never merge, token budget stays with the office).
4. **Starting a thread** (Role/Feature lines, role-tag title, branch `<type>/<topic>`). 5. **Pull requests** (subscribe,
no polling, report only when green and mergeable, re-check when asked). 6. **The process** (table below).
7. **Releases**. 8. **Your command line tool**. 9. **Adding an agent**. 10. **Connecting and updating** (links to the
install and cloud pages). 11. **Privacy and safety**. 12. **Changelog**.

## The copy-this block (draft wording for sign-off)

```text
Parks & Recs guide, version <N>  (https://github.com/lcnunes09/parks-and-recs/blob/main/docs/working-with-parks-and-recs.md)
<the shared rules list, one line per rule, exactly as the office keeps it>
Differences kept on purpose by this project: <none, or the list>
```

The block is rendered from `rulesToPaste()` plus the version line, so the three places that show it (the computer's
block, the Connections card's copy, the guide) cannot drift: a test renders the block and fails when the guide's
copy differs.

## New shared rules (draft wording)

- When merged work is worth shipping, tell the owner a release is needed and ask the Release keeper through the
  reporter's release request. Only the owner's own press publishes.
- When a project has its own command line tool, add every new command to its help, with an example, in the same change.
- Follow the Parks & Recs guide version recorded in your instructions. At the start of a thread, if you can read the
  guide and its version is newer, tell the owner what changed and propose the update; never apply it silently.

## Adopting when instructions already exist

The agent follows a fixed procedure, written in the guide:

1. Read the project's own instructions and the guide's block.
2. Sort every rule into four groups: **already the same**, **the guide adds** (not in the project), **conflicts** (the
   project says something different), **only the project has** (the guide is silent). Say which rules were matched by
   meaning, not by words.
3. Send the owner the four groups as one short report with a recommendation per conflict. The report is a question in
   the project's usual place for owner questions; it is not applied.
4. After the owner answers, write the agreed block. For every conflict the owner keeps, write a line under
   "Differences kept on purpose" with the project's rule. A later version check skips those.
5. Never delete a rule the project has. Never change instructions without the owner's answer.

This is why "differences" is a first-class part of the block: it turns a one-time judgment into something later
checks can respect.

## Version and change list

`GUIDE_VERSION` is one integer. Each entry in `GUIDE_CHANGES` has the version, a one-line summary and a plain
"what a project does" line (for example "add the release line", "nothing, informational"). The guide's changelog and
version line are rendered from it, so the checks are: the guide's version equals `GUIDE_VERSION`; the block's version
equals it; the newest changelog entry has that version; versions rise by one. Raising the version is part of any pull
request that changes the guide's rules (checked in review, and the test fails if the block changed and the version did
not, using a stored fingerprint of the block text).

How a project hears: at the start of a thread the agent reads the guide's first lines (the version) when it can. If
newer, it reads the changelog entries after its recorded version, tells the owner and proposes the update through the
adoption procedure (skipping kept differences). Computers also receive the shared rules on `parks-update`, as today,
and the release notes of Parks & Recs mention guide changes in one line.

## Handoff options

| Option | How the owner uses it | Works for | Trade-offs |
| --- | --- | --- | --- |
| **A. One sentence plus fetch** (recommended) | Say "follow the instructions in the Parks & Recs guide" with the link; the agent runs the adoption procedure and proposes the block | Local sessions and any project that can read a public web page or the repository | Nothing to install, always current. Needs the agent to be able to open the page. Cloud projects may block the host, so they use C |
| **B. A skill file** | Save `docs/project-kit/SKILL.md` as `.claude/skills/parks-and-recs/SKILL.md` in the project (or in the personal skills folder); then "use the Parks & Recs skill" | Local, and cloud projects when the file is committed (cloud sessions read the project's own skills folder, not the personal one) | A command in the folder, works offline once saved, but one more file per project; it holds only the procedure and the link, never the rules, so it rarely goes stale |
| **C. Paste the block** | Approve a pull request that adds the block to the project's own instructions file | Everything, including cloud projects (which do not read `~/.claude/CLAUDE.md` and may not open web addresses) | Most dependable, goes stale first: needs the version check or a re-paste |

Recommendation: A for the first contact, which ends in C written by the agent for the owner's approval. B is offered
as an extra. The skill holds no rules, only "read the guide, run the adoption procedure, compare the version", so
there is still one copy of the rules.

## The process table (in the guide)

| Situation | Process | Notes |
| --- | --- | --- |
| New behaviour in a project with a build step | spec, build, review, QA, ship | Spec waits for the owner's approval before any code |
| Small, well-understood fix | build, review, ship | The review stays; add a failing test first |
| Idea or question | spec only | Stops at an approved spec; building is a later decision |
| Docs, wording, config only | build, review, ship, no QA | QA on main still before a release |
| Screens | prototype, spec, build, review, QA, ship | The UX designer draws first; a design check on every screen change |
| Project with no build step (writing, scheduled tasks) | work, owner review | Rules about threads, pull requests and privacy still apply |

A project may name its own default; the block's "kept on purpose" line records it.

## Releases (project's side)

The agent never publishes. When work worth shipping is merged: say so to the owner in a plain line; run the reporter's
release request for the project; read its status word. If refused (project not on the release list, no app, no branch
rule, reporter not published), report the reason and list the owner's setup: add the project to the release list, install
the release GitHub App on it, require pull requests on the main line with the app off the bypass list, publish the
reporter for cloud threads. Details stay in `docs/release-setup.md`.

## Command line tool standard (in the guide)

One executable named after the project, with `help` (also `-h`, `--help`, and no arguments) that: lists every command,
grouped by purpose; shows one `Example:` per command; shows a `WARNING:` line (plain text, visible without colors) on
anything that deletes or overwrites; turns colors off for pipes, `NO_COLOR` and dumb terminals; shows the home folder
as `~`; exits 2 on an unknown command. A test reads the program's own command list and fails when a command is missing
from the help, lacks an example, or deletes without a warning. A docs table repeats it. An `install` command links the
tool into the user's path and keeps any file it replaces. Destructive commands take a backup first and make the owner
type a confirmation. Every new command is added to help, test and docs in the same pull request.

## Adding an agent (in the guide)

Summarises `new-agents-join-office`: creating an agent ends with an introduction (name, job, where it runs, model,
project, what it may do alone). The owner sees a hire card and presses Hire; nothing is drawn before. The report step
for scheduled and cloud agents needs only the environment's existing setup. A letting-go leaves the real task
running, so the card says how to stop it. Where the introduction step is not yet built, the guide says so and gives the
interim: tell the owner the agent exists and ask them to introduce it from the office.

## Tests (red first)

- Guide: has each required section heading; contains no `@`-address, personal path, owner login or key-shaped text.
- Block in guide equals the rendering of `rulesToPaste()` plus version line.
- `GUIDE_VERSION` equals the guide's version line and the newest changelog entry; entries rise by one.
- Every role named in the guide is in the roster; every reporter command named exists.
- The three new rules are in `STANDING_RULES`; the cloud guide's bullet list test still passes.
- Cloud guide no longer holds its own copy of the rules (links the block).
- README has the sections "What it is", "Use it with your projects" and links the guide.

## Security and privacy

- The guide is public: no key, host, address or person. A check scans it for secret-shaped text and the repository's
  secret scan covers it too.
- The agent only reads the guide and proposes changes. It writes nothing to the project's instructions before the owner
  answers, and never sends the project's instructions anywhere; the comparison happens in the project.
- A version check reads one public page; the office learns nothing from it. (If decision 3 is later approved, the
  reporter would send one allow-listed number.)
- Pasted rules never carry the owner's own words; the guide is written in neutral product language.

## SOLID and duplication

One source for the rules (single responsibility, no copies to drift); the guide, the card and the computer block are
renderings of it (open for new renderings, closed for edits). The skill depends on the guide's procedure, not the other
way round. The cloud guide keeps only environment setup, so each topic has one home.
