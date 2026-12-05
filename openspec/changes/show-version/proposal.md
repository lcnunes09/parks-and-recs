# Proposal: Show which release you are looking at

## Why

You run the office on more than one computer and update each with `parks-update`. Today nothing on screen says
which release a window is showing, so after an update you cannot tell at a glance whether it worked, or
whether two computers are on the same version. You asked for the release beside the office name:
"Parks & Recs | v0.7.0".

Like the rest of the office, this costs **0 tokens**.

## What Changes

- **The release beside the name.** The top of the side panel reads "Parks & Recs | v0.7.0". The version is in
  the same small grey print as an agent's job ("Sam | Generalist"), so the office name still leads.
- **It comes from what is installed.** The office reports the release it is actually running, not the newest
  one on GitHub, so after an update the label changes only once the new version is really running.
- **"dev" when it is not a release.** An office started from a copy of the code (as the builders do) says
  "Parks & Recs | dev".
- **Nothing until it knows.** Before the window first reaches the office, it shows just "Parks & Recs".

## Capabilities

### Modified Capabilities

- `office-view`: the summary at the top shows the running release.

## Impact

- The office server tells each window its release when the window connects.
- The office window shows it next to the name.
- No new dependency, no data change, and nothing for you to set up.
