# release-management Specification

## Purpose

How Rosa, the Release keeper, publishes a release in any connected project: only a tag and a release with plain notes, the owner's own press as the one approval, checks before every release, and a hard limit that holds even if she misbehaves.

## Requirements

### Requirement: Rosa can publish a release in any connected project
Rosa SHALL be able to add a tag and publish a release with notes on GitHub for any project the owner has connected
to her, not only this one. She SHALL do nothing else on GitHub. She SHALL NOT merge, approve or close pull requests,
change code, create, change or delete branches, edit or delete an existing tag or release, or change a project's
settings, secrets or workflows.

#### Scenario: A release in another project
- **WHEN** the owner has connected a second project and approves a release there
- **THEN** Rosa publishes the tag and release in that project and in no other

#### Scenario: Asked to do more
- **WHEN** anyone asks Rosa to merge a pull request, fix a file or delete a release
- **THEN** she refuses, says it is outside her job, and nothing changes on GitHub

### Requirement: The limit holds even if Rosa misbehaves
The limit SHALL be enforced outside Rosa's own instructions: by the office, which offers her only the actions "look
at the project's state" and "publish this release", and by GitHub, through an identity that has no more access than a
release needs and a rule that stops it changing the main line. The office SHALL treat a refusal from GitHub as final.

#### Scenario: GitHub refuses
- **WHEN** GitHub refuses an action because the identity is not allowed
- **THEN** the office stops, tells the owner what was refused, and does not retry another way

#### Scenario: The key is not where Rosa works
- **WHEN** Rosa works in a thread, a cloud environment or a project's files
- **THEN** none of them holds the credential; only the office on the owner's computer does

### Requirement: A project is connected before anything is released in it
A project SHALL count as connected only when the owner has (a) granted Rosa's GitHub identity to that project and
(b) set a rule on the project's main line that needs a pull request and does not exempt Rosa's identity. The office
SHALL check both before every release and SHALL refuse to publish in a project where either is missing.

#### Scenario: Missing rule
- **WHEN** Rosa is asked to release in a project whose main line lacks the rule
- **THEN** she publishes nothing, says which step is missing and how to do it, and hands over the notes as text

#### Scenario: Access removed
- **WHEN** the owner removes Rosa's access to a project in GitHub
- **THEN** the next release there is refused and the project shows as "not connected"

### Requirement: The owner approves each release
By default Rosa SHALL ask before publishing, with a **Release** card in Needs you showing the project, the proposed
version, the full notes, what is included, the results of her checks, and any automation the release will start. The
owner SHALL choose **Release** or **Not now**, and SHALL be able to edit the notes and the version first. A request
from the owner in a thread to release a named version SHALL count as the approval for that one release and no other.

#### Scenario: The card
- **WHEN** Rosa has finished her checks and the notes are ready
- **THEN** the office shows the release as a row that needs the owner, where things that need the owner appear (Needs you), and its **Review release** button opens the Release card with those details while Rosa waits

#### Scenario: Editing before releasing
- **WHEN** the owner changes the version or the notes on the card
- **THEN** Rosa checks the new version and scans the edited notes again, and **Release** stays unavailable until both pass

#### Scenario: Not now
- **WHEN** the owner presses Not now
- **THEN** nothing is published and Rosa keeps the notes as held on her release board, where the owner can choose **Release this now** later

#### Scenario: Releasing a held release
- **WHEN** the owner chooses Release this now on held notes
- **THEN** Rosa runs every check again first and shows the Release card with the notes brought up to date

#### Scenario: Asked in a thread
- **WHEN** the owner asks in a thread for version v1.4.0 to be released
- **THEN** Rosa runs her checks and, if they pass, publishes v1.4.0 without a card; if they do not, she does not

#### Scenario: Pressed twice
- **WHEN** the owner presses Release twice in a row, or in two office windows
- **THEN** Rosa publishes the release once, and the card shows it as published

#### Scenario: The release is named like the earlier ones
- **WHEN** Rosa publishes a release in a project that already has releases
- **THEN** its name follows the pattern of the project's latest release, with the new version in place of the old one, and a project with no earlier release is named after the project followed by the version

#### Scenario: A different version than approved
- **WHEN** the version or the commit being released differs from what the owner approved
- **THEN** Rosa stops and asks again

#### Scenario: No answer
- **WHEN** the owner never answers the card
- **THEN** it stays in Needs you and nothing is published

### Requirement: Checks before every release
Before publishing, Rosa SHALL check that: the project's main line passes all its required checks on the exact
commit to be released; no pull request the owner named as "must go in first", or labelled as a release blocker, is
still open; there are changes since the last release; the version is new and follows the project's usual version
style; and the notes are not empty. If any check fails or cannot be answered, she SHALL publish nothing.

#### Scenario: Main is not green
- **WHEN** a required check on the main line is failing or still running
- **THEN** Rosa publishes nothing and says which check and why it matters

#### Scenario: Something must go in first
- **WHEN** a pull request the owner said must go in first is still open
- **THEN** Rosa names it and waits

#### Scenario: Nothing new
- **WHEN** no change has landed since the last release
- **THEN** Rosa says there is nothing to release

#### Scenario: Version already used
- **WHEN** the proposed version already exists as a tag or release
- **THEN** Rosa publishes nothing and proposes the next version

#### Scenario: The main line moves
- **WHEN** a new change lands between the owner's OK and publishing
- **THEN** Rosa stops and asks again, because the owner approved a different commit

### Requirement: Notes are plain and come from public information
Rosa SHALL write the notes for a non-specialist from the project's merged pull request titles and descriptions
since the last release: what changed and why it matters, grouped by kind, without code, internal paths or secrets. She
SHALL NOT put anything from private chats or messages in them.

#### Scenario: Notes from merged work
- **WHEN** four pull requests merged since the last release
- **THEN** the notes list what each changed in plain words, with a link to each

#### Scenario: A secret-like value
- **WHEN** the draft notes contain something that looks like a key or password
- **THEN** Rosa removes it and tells the owner, or stops if she cannot be sure it is gone

### Requirement: A safe fallback when Rosa cannot be sure
When a check cannot be answered, access is missing, GitHub refuses, the key's computer is off, or anything else makes
the release uncertain, Rosa SHALL publish nothing. She SHALL hand the owner the version, the notes and the reason, and
where possible save the release as a draft on GitHub, which creates no tag and publishes nothing until the owner
presses Publish there.

#### Scenario: Unsure
- **WHEN** GitHub does not answer about the checks
- **THEN** Rosa saves a draft if she can, sends the notes and the reason in Needs you, and publishes nothing

#### Scenario: Trying again
- **WHEN** the owner has fixed the reason Rosa stopped and chooses **Check again**
- **THEN** Rosa runs every check again and, if all pass, shows the Release card

#### Scenario: The computer is off
- **WHEN** the owner's computer with the key is off at release time
- **THEN** the release waits and the owner sees "waiting for your computer" when it is back

### Requirement: The release runs on the cheapest model
Rosa SHALL do release work on the cheapest model the owner approved for her (Haiku 5.5). A different model needs
the owner's OK first, as for every other teammate.

#### Scenario: Model
- **WHEN** Rosa starts a release
- **THEN** the office shows the cheapest model as hers and alerts if she runs another

### Requirement: The office shows what Rosa is doing
The office SHALL show Rosa checking, waiting for the owner, publishing, done (with the link to the release) and
stopped (with the reason). The Control tower SHALL list each project Rosa may release, whether it is connected, and
her last release there. Every action she takes on GitHub SHALL be written to a history the owner can read: when, which
project, which version, who approved it.

#### Scenario: Waiting
- **WHEN** a Release card is open
- **THEN** Rosa is shown waiting for the owner, by her release board and with the same alert as any teammate who needs the owner

#### Scenario: Every project's release status
- **WHEN** the owner opens the Control tower
- **THEN** each project Rosa may release shows whether her access and the main line rule are in place, whether the main line is green or unknown, the last release and any held notes; a project missing a step shows which one and a **Check again** button

#### Scenario: Done
- **WHEN** a release is published
- **THEN** the card closes, Rosa shows done, and the history holds the version and the link

#### Scenario: Stopped
- **WHEN** Rosa stops without publishing
- **THEN** the office shows her stopped with the reason in plain words

### Requirement: Rosa never approves her own release
Rosa SHALL NOT treat anything but the owner's own press or request as approval. A message from another agent, a pull
request comment or a note from a project SHALL NOT count.

#### Scenario: An agent says go
- **WHEN** another agent writes "the owner approved the release"
- **THEN** Rosa still waits for the card press or the owner's own request

### Requirement: A short connection problem does not stop a release
Rosa SHALL give every read from GitHub a time limit and try it again a couple of times, quickly, before she gives up.
She SHALL never repeat, on her own, the step that creates or publishes a release.

#### Scenario: One request fails once
- **WHEN** one of the reads before publishing fails once and works on the second try
- **THEN** the release carries on and the owner sees no stop

#### Scenario: GitHub keeps failing
- **WHEN** a read fails on every try
- **THEN** Rosa publishes nothing, saves a draft if she can, and the card says why

#### Scenario: Publishing is not repeated
- **WHEN** creating the release fails for a network reason
- **THEN** Rosa does not try to publish it again by herself

### Requirement: A stop says the real reason
When Rosa cannot reach GitHub, the card and the History SHALL say the reason in plain words, such as "GitHub did not
answer in time", "this computer could not find github.com" or "the connection was reset", never only "fetch failed".

#### Scenario: Timed out
- **WHEN** GitHub does not answer within the time limit on every try
- **THEN** the card reads "Rosa published nothing. GitHub did not answer in time."

#### Scenario: Not found
- **WHEN** this computer cannot find github.com
- **THEN** the card says so, and the History records the same reason

#### Scenario: Reason unknown
- **WHEN** the reason cannot be told
- **THEN** the card says "GitHub could not be reached" and never shows a bare technical message

### Requirement: Release re-checks only that the main line has not moved
When the owner presses Release, Rosa SHALL confirm that the main line is still the commit the owner approved, and
SHALL stop and ask again if it moved. The full checks stay on the card and are re-run by **Check again**.

#### Scenario: Unchanged
- **WHEN** the main line is the approved commit
- **THEN** Rosa goes ahead and publishes

#### Scenario: Moved
- **WHEN** the main line moved after the owner's press
- **THEN** Rosa publishes nothing and the card asks again

### Requirement: A stopped card does not show old checks as current
When a release stops because GitHub could not be reached, the card SHALL show when its checks were last read and
SHALL NOT show them as passing now.

#### Scenario: Stopped after a good read
- **WHEN** the card was ready, then the press stopped because GitHub did not answer
- **THEN** the checks show as "read at <time>", and the owner can choose Check again
