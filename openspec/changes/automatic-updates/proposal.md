# Proposal: Updates that happen by themselves, and tell you when they need you

## Why

After changes are merged, keeping your computers and your cloud setup current still takes several separate steps:
the update command, putting the relay online, publishing the cloud reporter, pasting a changed line into your cloud
environment, and restarting the office. Worse, you cannot easily tell **when** something changed or **whether**
it matters to you. A missed step looks like a bug (cloud threads that never appear, a relay that is a version behind),
and you only find out later.

The root of the worst step is the cloud setup line. Today it contains a fingerprint of the cloud reporter, so it
changes every time the reporter changes, and every change means a manual paste into a place the office cannot reach.
That is why it keeps coming up.

## What Changes

- **A cloud setup line that never changes again.** You paste one line into your cloud environment once. From then on,
  each new cloud thread fetches the current reporter by itself and installs it only after checking it really came
  from you. A new reporter reaches cloud threads without another paste.
- **The office says plainly when an update is waiting.** It shows what is new, what it will do about it, and whether
  it can do it alone. It only claims what it can actually know (see "What the office can know" below).
- **The office applies what is safe, by itself, on your computers.** With your one-time OK, each computer pulls the
  merged changes, installs them, puts the cloud reporter online and restarts the office at a quiet moment, then tells
  you what it did. It never touches anything unfinished, and it never publishes a release for you.
- **One clear status: "You are up to date", or "One thing left for you".** When something needs you, the office
  names exactly one action, the most important one, in plain words and with the exact thing to do. When nothing
  does, it says you are up to date and when it last checked.

## What the office can know, and what it cannot

| Question | Can the office know? | How |
| --- | --- | --- |
| Are there merged changes this computer has not picked up? | Yes | It compares this computer's copy of the code with the latest on GitHub. |
| Is there a release newer than the one running? | Yes | It reads the latest release and compares. |
| Are merged changes waiting for a release? | Yes | It compares the latest release with the latest code. |
| Is the relay behind the code? | Yes | The relay reports which version of itself is online; the office compares. |
| Is the latest cloud reporter published? | Yes | The relay reports which one it serves. |
| Are cloud threads running the latest reporter? | Partly | Only once a cloud thread has reported in, which tells the office which reporter it ran. |
| Did you paste the new setup line into your cloud environment? | **No** | Claude's cloud settings cannot be read from here. The office can only notice when a cloud thread reports in with the new setup. |
| Is Cloudflare signed in on this computer? | Yes | The update checks before it tries. |

Anything the office cannot know is shown as "not known yet", never as a guess.

## What can and cannot be automatic

| Step | Automatic? | Why |
| --- | --- | --- |
| Pick up merged changes and install them | Yes, with your OK once | Safe when nothing unfinished is in the way. |
| Publish the cloud reporter | Yes | Uses the key already on your computer. |
| Put the relay online | Yes, only while Cloudflare is signed in | It needs your Cloudflare sign-in; when that has expired the office says so and this becomes your one thing. |
| Restart the office | Yes, at a quiet moment | A restart briefly hides the live view. |
| Pasting a setup line into your cloud environment | **No**, but needed **once** | Cloud settings cannot be changed from here. After the first paste it never changes again. |
| Publishing a new release | No | It stays your decision; the office only tells you when one is worth publishing. |

## Capabilities

### New Capabilities

- `stable-cloud-setup`: one cloud setup line that is pasted once and never needs to change, and a reporter that stays
  current on its own, verified before it is trusted.
- `update-status`: the office tells you what is waiting, what it will do and what is left for you, naming a single action.
- `automatic-updates`: each computer keeps itself current by itself, safely, and tells you what it did.

### Modified Capabilities

None. (The earlier one-step update keeps working as the way to run everything on demand.)

## Out of scope

- Changing anything about your Cloudflare plan or settings.
- Reading or writing your cloud environment's settings, which is not possible from here.
- Publishing releases on your behalf.
- Drawing the status in the office: this needs a design check by the UX designer before it is built.
- Updating the cloud reporter inside cloud threads that are already running (only new threads get the new one).

## Sign-off points

1. **Which way the cloud reporter is trusted** (the main decision, explained in `design.md`):
   **Recommended: a signed note.** Your computer signs each new reporter; the setup line checks the signature before
   installing anything. Even someone who got into your Cloudflare account could not make your cloud threads run
   their code. The alternative, fetching whatever the relay serves with no check, is simpler but means that access to
   the relay equals running code in every cloud thread. Keeping today's fingerprint in the line is safest but is the
   very thing that forces a paste each time.
2. **Automatic updates on or off by default.** Recommended: off until you switch it on once; then on for every computer.
3. **Putting the relay online without you asking.** Recommended: yes, but only from a clean copy of the latest main
   version while Cloudflare is signed in.
4. **One migration paste**: moving to the new line is one last manual paste per cloud environment.

## Impact

- Updater: gains a background check and an automatic mode; the on-demand update stays.
- Reporter and its setup line: new line, signature check and self-refresh.
- Relay: serves the current reporter note and reports which version of itself and of the reporter it holds.
  No change to its Cloudflare plan, limits or settings, and the added checks cost a handful of requests a day.
- Office: new update status data for the screen (UI built later after a design check).
- No new dependency. 0 tokens. Nothing new leaves your computer except to your own relay and GitHub's public release data.
