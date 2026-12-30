# Parks & Recs

## What it is

Parks & Recs is a small 3D office that runs on your own computer. Each AI agent that works on your projects
(Claude Code sessions, cloud sessions, scheduled tasks) shows up as a teammate at a desk. You see who is working on
what, who is waiting for you, and which pull requests are ready, in one place. When they are idle, the teammates
take breaks, play games and look after a pet. That life runs on plain code and costs no tokens.

Anything that needs your decision lands in one list. Agents never merge a pull request: only you do.

**Who it is for:** anyone who runs several AI agents across projects, code or not, and wants one calm view of the work.

## Use it with your projects

Hand a project to the office with one sentence to its agent: "follow the instructions in the Parks & Recs guide".
The guide has everything a project needs: a block of rules to copy once, how to adopt it without overwriting the
project's own rules, how threads and pull requests are followed, and how to ask for a release.

**Read the guide: [docs/working-with-parks-and-recs.md](docs/working-with-parks-and-recs.md).**

## What you need

- A computer with Ubuntu (on Windows, through WSL) or a Mac, Node.js and a GitHub account.
- The Claude apps or Claude Code you already use (and optionally OpenAI Codex or Google Antigravity). Nothing is
  sent anywhere except short status facts to your own office; message text never leaves your computer.

The full concept and roadmap: [Agent Office proposal](https://claude.ai/artifact/GXwSBCJdGBdCv5mAJFxiWB).

## How we build it

We use [OpenSpec](https://github.com/Fission-AI/OpenSpec) for spec-driven development:

1. **Propose.** The Spec writer creates a change in `openspec/changes/<name>/`: `proposal.md` (why and what),
   `specs/` (requirements with WHEN/THEN scenarios), `design.md` (how) and `tasks.md` (steps).
2. **Approve.** The owner reviews the change in a pull request. Nothing is built before approval.
3. **Apply.** The Builder implements the tasks test-first.
4. **Archive.** After merge, the Release keeper archives the change so `openspec/specs/` describes the
   system as it is now.

Branch, commit and pull request rules: [CONTRIBUTING.md](CONTRIBUTING.md).

## Repository map

| Path                 | What it holds                                                                           |
| -------------------- | --------------------------------------------------------------------------------------- |
| `openspec/`          | Living specs (`specs/`) and proposed changes (`changes/`)                               |
| `team/`              | The company roster, base agent definitions and per-project add-ons                      |
| `.claude/skills/`    | OpenSpec workflows for Claude Code (`/openspec-propose`, `/openspec-apply-change`, ...) |
| `.github/workflows/` | CI: validates every spec and change on each pull request                                |

## Set up the office on a computer

One command, on a new computer or one that is half set up (Ubuntu on Windows or a Mac). It does only what is
missing and asks only for keys this computer doesn't have:

```bash
gh auth login
bash <(gh api -H 'Accept: application/vnd.github.raw' repos/<your-github-name>/parks-and-recs/contents/scripts/setup.sh)
```

Using a fork, or your own copy? Put your own GitHub name where it says `<your-github-name>` (for the original project, that is `lcnunes09`). More in
[docs/install.md](docs/install.md#forks-clones-and-new-computers).

Details, and adding another computer with your [office code](docs/install.md#join-with-the-office-code): [docs/install.md](docs/install.md#set-up-a-computer-with-one-command).

## Local checks

```bash
npm ci
npm run spec:validate
```

## Status

Phase 0 (foundations). See `openspec/changes/` for what is being proposed right now.
