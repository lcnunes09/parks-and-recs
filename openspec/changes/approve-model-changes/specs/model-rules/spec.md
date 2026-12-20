## Purpose

The team's model rule: every agent works on Sonnet 5.5 unless you said yes to something bigger. Covers each
agent's model, asking before Opus or Fable, your standing approvals, and the alert when something runs on a model
you did not approve.

## ADDED Requirements

### Requirement: The house rule groups the models
The house rule is that everyone works on Sonnet 5.5 and Opus or Fable needs your OK. Models are grouped as allowed
(Sonnet 5.5 and the smaller Haiku) and needing your OK (Opus and Fable, any version). A model the office does not
recognise SHALL count as needing your OK. The office SHALL show the rule through each agent's model chip, notes
and questions, not as a line of its own: neither Team nor the Control tower opens with a "House rule" banner.

#### Scenario: No rule banner
- **WHEN** you open Team or the Control tower
- **THEN** no line spells out the house rule, and each agent's model chip says whether it follows it

#### Scenario: Unknown model name
- **WHEN** a session reports a model the office has never heard of
- **THEN** it is treated as needing your OK, not as allowed

### Requirement: Every agent has a model
Each agent in the team roster SHALL have a model: its own, or the team default, Sonnet 5.5. Each of the Inbox
Manager's shifts SHALL have its own model. The office SHALL refuse to start with a roster model that is not a
plain model name, and say which line is wrong.

#### Scenario: No model of its own
- **WHEN** the roster gives the QA tester no model
- **THEN** the office shows Kenji on "Sonnet 5.5 (team default)"

#### Scenario: A shift on its own model
- **WHEN** the roster sets Otto's Promo sweep to Haiku 5.5
- **THEN** Otto's card lists the Promo sweep on "Haiku 5.5" and his other shifts on "Sonnet 5.5 (team default)"

### Requirement: Ask before a bigger model
When an agent is about to start a helper on Opus or Fable that nothing allows, it SHALL stop and ask in Needs you,
naming the thread, the agent and the model, and saying "If you do nothing, it does not start". The buttons are
**Allow this helper once**, **Allow <model> for this thread** and **Don't start it**. It counts toward the Needs
you number, lantern, N key and tab title. If the office is closed or nobody answers, Claude Code asks in its own
prompt; the helper never starts without a yes.

#### Scenario: Asking
- **WHEN** Leo starts a helper on Opus 5.5 and nothing allows it
- **THEN** Needs you says "Leo wants to start a helper on Opus 5.5", names the thread, says "If you do nothing, it
  does not start", and offers Allow this helper once, Allow Opus 5.5 for this thread and Don't start it

#### Scenario: Don't start it
- **WHEN** you press Don't start it
- **THEN** the helper does not start on Opus 5.5 and Leo is told the model was not approved

#### Scenario: Allow for this thread
- **WHEN** you press Allow Opus 5.5 for this thread on the question
- **THEN** the helper starts, the approval is recorded for that thread, and the next Opus 5.5 helper in that
  thread starts without asking

#### Scenario: Office closed
- **WHEN** the office is not running and Leo starts a helper on Fable
- **THEN** Claude Code shows its own permission prompt, and nothing starts until you answer it

#### Scenario: Sonnet needs no question
- **WHEN** Leo starts a helper on Sonnet 5.5 or Haiku 5.5
- **THEN** nothing is asked and nothing appears in Needs you

### Requirement: Standing approvals
Every button that allows a model SHALL record a dated approval for one version of that model ("Opus 5.5") with
one reach: **this thread** (until it ends), **a project** (until you remove it) or **a teammate** (every thread,
shift or roster entry, until you remove it). **Allow this helper once** records nothing. Only your own press of a
button creates an approval, never anything a thread says.

#### Scenario: Allow for a thread
- **WHEN** you press Allow Opus 5.5 for this thread on Nova's thread
- **THEN** Nova's thread may use Opus 5.5 until it ends, and no other thread gains that permission

#### Scenario: Allow for a project
- **WHEN** you press Allow Opus 5.5 for next-game
- **THEN** every thread in next-game may use Opus 5.5, including threads that start later, until you remove it

#### Scenario: Allow for a teammate
- **WHEN** you press Allow Fable 5.2 for Otto on a scheduled shift
- **THEN** every shift of Otto's may use Fable 5.2 until you remove it

#### Scenario: Remove
- **WHEN** you remove "Everything in next-game may use Opus 5.5"
- **THEN** the next Opus 5.5 helper in next-game asks again

#### Scenario: A thread approval ends with the thread
- **WHEN** a thread with an approval ends
- **THEN** its approval disappears from the Control tower by itself

#### Scenario: Unknown thread or project
- **WHEN** a helper starts on Opus 5.5 and the office cannot tell which thread or project it belongs to
- **THEN** a thread or project approval does not apply, and the question is asked

#### Scenario: A newer version asks again
- **WHEN** Opus 5.5 is approved for a project and a helper there starts on a newer Opus
- **THEN** the question is asked again

#### Scenario: Allow once
- **WHEN** you press Allow this helper once
- **THEN** that one helper starts and nothing is recorded

### Requirement: Each agent's model is easy to see
Every Team row SHALL show a small chip with the model the agent is using now in plain words ("Sonnet 5.5"), or
the model it is set to when it is not working. The chip SHALL say in words as well as colour whether the model
follows the rule ("Opus 5.5 · not approved" when it does not), and SHALL NOT use red for it. The Tokens tab SHALL show each agent's model next to its numbers, and SHALL say that the
office's own fun lines are written by Haiku 5.5 on your separate key.

#### Scenario: Team row
- **WHEN** Iris is working on Sonnet 5.5
- **THEN** her Team row shows a "Sonnet 5.5" chip

#### Scenario: Tokens tab
- **WHEN** you open the Tokens tab
- **THEN** each agent's row names its model, and a note says "Fun lines: Haiku 5.5, on the office's own key"

### Requirement: A calm note for a model you did not approve
When a session reports, or the roster or a shift sets, Opus or Fable and nothing allows it, the office SHALL show
a note in its own "Models" group above the projects, saying "Nothing is stopped". A note is information: it SHALL
NOT count toward the Needs you number, lantern, N key or tab title, and SHALL NOT appear in Needs you. Nothing in
the flow is red. The teammate's row carries a calm dashed chip, "<model> · not approved".

#### Scenario: What a note says
- **WHEN** a note is showing
- **THEN** it names the thread (title, project, pull request and a link; "Untitled session" if it has no title),
  the teammate and role, "Using: <model>" (or "Set to:" for a shift or the roster), "Your rule: Sonnet 5.5", and one
  sentence saying bigger models use your plan limit faster and nothing has stopped, with no price or amount

#### Scenario: A session switched model
- **WHEN** Nova's session on "Sync visibility" reports Opus 5.5 and nothing allows it
- **THEN** the Models group shows a note naming "Sync visibility", its project and pull request, "Using: Opus 5.5"
  and "Your rule: Sonnet 5.5", Nova's row carries "Opus 5.5 · not approved", and Nova keeps working

#### Scenario: Not counted
- **WHEN** one note is showing and nothing else waits on you
- **THEN** the Needs you number, the lantern, the N key and the tab title show nothing waiting

#### Scenario: A scheduled shift on Fable
- **WHEN** the roster sets Otto's Calendly check to Fable 5.2 and you have not approved it
- **THEN** the Models group shows a note that says "Set to: Fable 5.2", Otto's chip reads "Fable 5.2 · not approved"
  and the Control tower says so

#### Scenario: Thread without a title
- **WHEN** a thread on an unapproved model has no title
- **THEN** its note reads "Untitled session"

#### Scenario: Nothing to note
- **WHEN** every agent is on a model your rule allows or you have approved
- **THEN** no Models group, no empty heading and no zero is drawn

#### Scenario: Back on the rule
- **WHEN** Nova's next report says Sonnet 5.5
- **THEN** the note goes away by itself and the chip reads "Sonnet 5.5"

#### Scenario: The thread ends or is archived
- **WHEN** a thread with a note ends, or you archive it
- **THEN** its note goes away by itself

### Requirement: Buttons that change something
Each note SHALL offer only buttons that record an approval. A button reads "Allow <model> · this thread only", "Allow <model> · all of <project>" or, for a shift or the roster, "Allow <model> · <teammate> everywhere", with a small grey hint under it ("Ends when the thread ends", "Covers N threads", "Covers every thread and shift"). A project name never stands alone on a button. Nothing says "saved" before a press. There is no hide and no "Keep the rule".

#### Scenario: Before a press
- **WHEN** a note is showing and nothing has been pressed
- **THEN** it offers the buttons with their hints, and no line says anything is saved

#### Scenario: Allow for this thread
- **WHEN** you press Allow Opus 5.5 · this thread only on Nova's note
- **THEN** the note goes away, the chip no longer says "not approved", the Models group shows the quiet line, and
  the Control tower lists the approval

#### Scenario: Allow for the project
- **WHEN** Nova and Leo are both in next-game on Opus 5.5 and you press Allow Opus 5.5 · all of next-game
- **THEN** both notes go away at once, and the hint had said "Covers 2 threads"

#### Scenario: One project button
- **WHEN** two threads of one project are on the same model
- **THEN** the project button appears on the first note only, and its hint counts the live threads of that project on that model

#### Scenario: After a press
- **WHEN** you allow a model from a note
- **THEN** one quiet line replaces the buttons and stays in the group until the next change, with a Remove link that opens the Control tower

#### Scenario: The quiet line names its reach
- **WHEN** you allow Opus 5.5 for a thread, for next-game, or for Otto
- **THEN** the line reads "Allowed for this thread until it ends", "Allowed for all of next-game until you remove it" or "Allowed for Otto everywhere until you remove it"

#### Scenario: A button for a shift
- **WHEN** a note is about Otto's Calendly check
- **THEN** its button reads "Allow Fable 5.2 · Otto everywhere"

#### Scenario: No way to hide
- **WHEN** a note is showing
- **THEN** there is no button that hides it while the model stays unapproved

### Requirement: Help for switching back, never a fake fix
The office SHALL NOT claim to change a session's model, message a thread or stop work, because it only listens.
Each note SHALL show plain help, never a fix button, saying where the model is set. A **Copy** appears only where
there are words to type or paste, then reads "Copied" for two seconds. Pasted text is fixed, never built from
thread text. From the second note in a stack the help folds under "How to switch it back".

#### Scenario: Local session
- **WHEN** a note is about a session on your computer
- **THEN** it says "In that thread, type /model and choose Sonnet 5.5", and Copy puts exactly "/model" on the
  clipboard

#### Scenario: Cloud thread
- **WHEN** a note is about a cloud thread
- **THEN** it also offers the fixed message "Please switch this thread to Sonnet 5.5." with a Copy, and says it
  only works if the thread can switch its own model

#### Scenario: Scheduled shift
- **WHEN** a note is about a scheduled shift
- **THEN** it says to open Otto's scheduled task for Calendly check and set the model to Sonnet 5.5, and has no
  Copy

#### Scenario: Roster, Codex or another tool
- **WHEN** a note is about the roster, Codex or another tool
- **THEN** it says where to change the model there, and has no Copy, because /model belongs to Claude Code

#### Scenario: Nothing is sent
- **WHEN** you press Copy
- **THEN** only your clipboard changes; nothing is sent to any thread and nothing is stopped

### Requirement: Several notes at once
Two notes SHALL show whole. From a third, the rest SHALL wait behind "Show N more". The group heading SHALL count
the notes ("2 notes").

#### Scenario: Three notes
- **WHEN** three threads are on unapproved models
- **THEN** two notes show whole, the third waits behind "Show 1 more", and the heading says "3 notes"

### Requirement: The office never stops the work
A note SHALL NOT stop or change the running work. Sending a message to a thread from the office, so that it
switches its own model, is out of scope here and would be its own proposal.

#### Scenario: A note leaves the work alone
- **WHEN** a note is showing for Nova
- **THEN** Nova keeps working, and nothing in the office ends or changes her session
