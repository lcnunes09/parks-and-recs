# Proposal: Report from any start folder

## Why

On 2026-12-06 a thread in your Claude project ("3D Agent Office") did real work in Parks & Recs, with the relay
set up in its environment, and nothing appeared on the patio. The relay and the reporter both worked when we
ran them by hand. The reporter just never ran: project threads open one folder above the repository, and
Claude Code only reads a repository's hook settings when a session opens inside that repository. Cloud
sessions started straight from the repository (the way the Cloud crew was first tested) open inside it, so
they report; project threads don't.

## What Changes

- **One extra line in your cloud environment's setup script.** When the environment gets ready, it also sets
  the reporter up in the folder that project threads open in. You add this once; every new thread uses it.
- **Project threads join the Cloud crew.** A thread in your Claude project shows on the patio like any other
  cloud session: thinking, the tool it uses, replied.
- **Nothing shows twice.** A session that opens inside the repository already reports through the
  repository's own settings, so the extra setup stays quiet there. One session is always one character.
- **Nothing changes on your own computers**, and the setup line does nothing in an environment without
  Parks & Recs in it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cloud-crew`: cloud sessions report whichever folder they open in, once each.

## Impact

- `packages/hooks`: a small setup command for the cloud and a guard in the reporter.
- `docs/cloud-crew.md`: the extra setup-script line.
- Your cloud environment "Default": one line added to its setup script (exact text in the build PR and docs).
- No new dependency. 0 tokens.
