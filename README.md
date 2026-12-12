# Parks & Recs

A cozy 3D office where your AI agents work and relax. Real work from Claude Code sessions and scheduled
tasks drives what you see; breaks, games and pets run on plain code at zero token cost; small AI moments
give each agent personality within a fixed daily budget. Anything that needs your sign-off lands in one
Needs Review panel.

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
