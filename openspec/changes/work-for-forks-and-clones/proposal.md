# Proposal: The office works for forks, clones and new computers

## Why

The project is public. Someone can copy it on GitHub (a fork) or just download it (a clone) and run their own
office. Today a few things still assume the office belongs to its first owner: updates always come from the
original project, the one-line setup always fetches the original project, and the setup text names a
workspace that only the first owner has. A stranger would update from the wrong place, or hit instructions that
don't apply to them. The same setup is also used by the first owner on a new computer, and today it doesn't
ask whether that computer is joining an existing office or starting a new one.

## What Changes

- **Updates come from the copy you run.** The office updates from the releases of the project you cloned. A
  fork updates from its own releases; a plain clone of the original updates from the original. If the copy has
  no releases of its own, the office says so in one line and offers to follow the original project instead. You
  can also name the project yourself in your settings, which always wins.
- **The setup line works for any copy.** The README and install guide show the line with a place to put your own
  GitHub name. The setup command, when run inside a copy, uses that copy's own project.
- **Setup asks one question first: new office or joining one?** On a new computer it asks "Is this computer
  joining an office you already have, or starting its own?"
  - **Joining:** it asks for your relay address and keys (the ones you already use), gives this computer its own
    name, and the computer shows up in your one shared office.
  - **Starting its own:** it asks for nothing about a relay. The office works on its own on this computer, and
    the guide explains how to add a relay later.
  A computer that is already set up is never asked again.
- **Nothing in the guides is tied to one person.** The README, install guide and setup prompts use neutral
  names and examples. The fun-budget key is described as a key from any workspace in your Claude Console with a
  spend limit, not a workspace with a particular name.
- **Updates stay per computer.** A fork's or new computer's automatic-update switch starts off, as it does today.

## Out of scope

- Releasing on behalf of a fork: forks run their own Release workflow.
- Rewriting history or old pull requests.
- Making relay setup automatic; it stays a one-time manual step.
- Changing how teammates, names or the office look: a fork keeps the same starter team and can edit it.

## Capabilities

### New Capabilities

- `office-updates`: where the office finds its updates, for the original, forks and clones.

### Modified Capabilities

- `computer-setup` (still a pending change; this adds the new-or-joining question and the copy-aware setup
  line).

## Impact

- The updater, the setup starter and its prompts, the README and install guides.
- No new dependency. Nothing new is sent anywhere.

## Sign-off

- You approve this proposal by merging its pull request.
- Two choices for you, with my recommendation: (1) when a fork has no releases, **offer** the original's releases
  (recommended) rather than update silently from them; (2) ask "joining or new" **once per computer** and
  remember the answer (recommended).
