## ADDED Requirements

### Requirement: The office shows one update status
The office SHALL always show one of these update states: up to date, updating, something waiting that it will handle,
one thing left for you, or not able to check right now. It SHALL show when it last checked, in your local time.

#### Scenario: Nothing is waiting
- **WHEN** this computer, the relay and the cloud reporter all match the latest merged work
- **THEN** the office says you are up to date and when it last checked

#### Scenario: Something waits and the office will handle it
- **WHEN** an update is waiting and this computer can apply it by itself
- **THEN** the office says what is new, what it will do and when, and that you need to do nothing

#### Scenario: Something is waiting for you
- **WHEN** an update is waiting that this computer cannot apply by itself
- **THEN** the office says "one thing left for you" and names that single action

#### Scenario: The check cannot run
- **WHEN** GitHub or the relay cannot be reached
- **THEN** the office says it could not check and when it will try again, and does not claim you are up to date

### Requirement: Exactly one action is named at a time
When more than one thing needs you, the office SHALL name only the most important one, say how many more are
waiting, and show the next one only after the first is done.

#### Scenario: Two things need you
- **WHEN** Cloudflare needs a sign-in and a release is worth publishing
- **THEN** the office names only the first, in a fixed order of importance, and says one more is waiting

### Requirement: The action is explicit and doable
Each named action SHALL say what to do, where to do it and what will change afterwards, with any command ready to copy,
and SHALL be removed from the status as soon as the office sees it is done.

#### Scenario: Cloudflare is signed out
- **WHEN** the relay is behind and Cloudflare is signed out on this computer
- **THEN** the action names signing in to Cloudflare, gives the exact command, and says the update will finish by itself afterwards

#### Scenario: A release is worth publishing
- **WHEN** merged changes that affect the office itself are not in any release
- **THEN** the office says how many changes wait, that they do not reach the office until a release is published, and that publishing is your decision

#### Scenario: The one-time cloud paste
- **WHEN** cloud work is set up on your relay and no cloud thread has yet reported using the stable setup
- **THEN** the office names pasting the stable line into your cloud environment as the action, shows the line, and
  says the office cannot see whether it was pasted

#### Scenario: The paste is confirmed
- **WHEN** a cloud thread reports in using the stable setup
- **THEN** that action disappears and does not come back

### Requirement: The office states only what it knows
For each item, the office SHALL show "up to date", "behind", "not known yet" or "not applicable". It SHALL NOT show a state it cannot read.

#### Scenario: No cloud thread has run lately
- **WHEN** no cloud thread has reported since the last cloud reporter change
- **THEN** the cloud item says "not known yet" and not "up to date"

#### Scenario: No relay on this computer
- **WHEN** this computer has no relay set up
- **THEN** relay and cloud items say "not applicable" and are never listed as left for you

### Requirement: Each computer shows its own state
The status SHALL describe the computer you are looking at, and mention whether another of your computers is behind, only when it has reported its own state.

#### Scenario: The second computer is behind
- **WHEN** another computer reported that it is behind the latest merged work
- **THEN** the office says which computer, without turning it into a task for this one

### Requirement: A record of what changed
The office SHALL keep a short history of updates that were applied (what, when, which computer, result) for the last 30 days.

#### Scenario: You ask what changed
- **WHEN** you open the update history
- **THEN** you see the recent updates in plain words, newest first, including any that failed and why

### Requirement: The status has one fixed home and stays quiet
The office SHALL show the update status as an Updates card in the Control tower, always present. A small badge reading "1 update step left" SHALL appear at the top right of every screen only while the state is "one thing left for you", and SHALL open that card. The status SHALL NOT use the needs-you colour, a sound, the alert lantern or the tab count, because it is information and not a thread waiting on you.

#### Scenario: Nothing is left
- **WHEN** the state is up to date, updating, on its way or could not check
- **THEN** the Updates card shows it and no badge appears

#### Scenario: One thing is left
- **WHEN** the state is "one thing left for you"
- **THEN** the badge appears, is dark and silent, is not counted in any tab, and opens the Updates card

### Requirement: The card reads the same way every time
The Updates card SHALL show, in this order: one short headline, one detail line, the single action if any, when it last checked in your local time, and the switch. A "Details" link SHALL show four rows (this computer, relay, cloud reporter, release), each "up to date", "behind", "not known yet" or "not applicable", in plain grey text. A "What changed" link SHALL open the update history.

#### Scenario: Wording per state
- **WHEN** the state is up to date, updating, on its way, one thing left or could not check
- **THEN** the headline reads "You are up to date", "Updating now", "An update is on its way", "One thing left for you" or "Could not check for updates", and "on its way" only appears when updating by itself is on

#### Scenario: The action names its next step
- **WHEN** one thing is left
- **THEN** the card shows the action's title, where to do it, the command ready to copy, what happens afterwards, and "1 more waiting" if others remain, and nothing about the others until this one is done
