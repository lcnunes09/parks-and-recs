# Proposal

## Why

Running the cloud reporter command printed the long cloud setup line and a "paste it once" request every time,
even when nothing had changed. Seeing it made it look as if an update or a paste was waiting when none was. It also
raised the signed note's number on every run, so cloud threads fetched a note that said nothing new. And when the
`parks-update` command was missing from a computer's shell, the only message was "command not found".

## What Changes

- The reporter command ends with one plain line. Either "Nothing to do" (the setup line has not changed since you
  were last shown it), "Nothing to paste" (the reporter was updated but the line is the same), or the single step
  that is needed, with the line printed only then.
- `--show-line` prints the line on request.
- The office cannot see what was pasted into a cloud environment, so the first time it shows the line and says so;
  afterwards it remembers that it was shown, and stays quiet until the line really changes (a new key or address).
- When the reporter is exactly the one already online, nothing is sent and the signed note's number stays the same.
- The update check and the reporter command print the one setup command (`npm run office:setup`) when this
  computer's shell does not have `parks-update`.

Nothing changes in how updates are applied; the automatic-updates status and its "one step left" card are not touched.
