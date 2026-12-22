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

### Requirement: A small warning for a different model
When a session reports, or the roster or a shift sets, Opus or Fable and nothing allows it, the office SHALL show a small warning in its own "Models" group above the projects. The warning says only which thread uses which model and that it differs from your default, and has one **Dismiss** button. It SHALL NOT count toward the Needs you number, lantern, N key or tab title, and SHALL NOT appear in Needs you. The teammate's row carries a calm dashed chip, "<model> · not approved".

#### Scenario: What a warning says
- **WHEN** a warning is showing
- **THEN** it names the thread (title, project; "Untitled session" if it has none) and the teammate, says "Using <model>, not your default <default>", and offers Dismiss; it has no help text, no Copy, no allow button and no line about plan limits

#### Scenario: A session switched model
- **WHEN** Nova's session on "Sync visibility" reports Opus 5.5 and nothing allows it
- **THEN** the Models group shows a warning naming "Sync visibility", "Using Opus 5.5, not your default Sonnet 5.5", and Dismiss; Nova's row carries "Opus 5.5 · not approved" and Nova keeps working

#### Scenario: Not counted
- **WHEN** one warning is showing and nothing else waits on you
- **THEN** the Needs you number, the lantern, the N key and the tab title show nothing waiting

#### Scenario: A scheduled shift on Fable
- **WHEN** the roster sets Otto's Calendly check to Fable 5.2 and you have not approved it
- **THEN** the Models group shows a warning that says "Set to Fable 5.2, not your default Sonnet 5.5", and Otto's chip reads "Fable 5.2 · not approved"

#### Scenario: Nothing to warn about
- **WHEN** every agent is on a model your rule allows or you have approved
- **THEN** no Models group, no empty heading and no zero is drawn

#### Scenario: Back on the default
- **WHEN** Nova's next report says Sonnet 5.5
- **THEN** the warning goes away by itself and the chip reads "Sonnet 5.5"

#### Scenario: The thread ends or is archived
- **WHEN** a thread with a warning ends, or you archive it
- **THEN** its warning goes away by itself

### Requirement: Dismiss
Each warning SHALL have one **Dismiss** button and no other button. Dismiss means "I know, and I want this". It SHALL hide that warning for that thread on that model until the thread ends or its model changes, and SHALL NOT allow anything or change any model. The row chip stays.

#### Scenario: How Dismiss looks
- **WHEN** a warning is showing, in the light or dark look, in a column or on a phone
- **THEN** Dismiss is a quiet outlined pill: no fill, a thin line in the card's line colour, the app's own font at 12px, about 28px tall, in the same family as the project chip and link above it; it sits at the right end of the "Using ..." line and wraps under that line, right aligned, when the column is narrow; on a phone its tap area is at least 44px tall without looking larger; it shows a clear focus ring; it is never red, never a solid grey block and never the browser's own button look

#### Scenario: The same look for Show more
- **WHEN** a third warning waits behind "Show N more"
- **THEN** that button uses the same quiet pill look as Dismiss

#### Scenario: Dismissing
- **WHEN** you press Dismiss on Nova's warning for Opus 5.5
- **THEN** the warning goes away, the chip stays, and nothing is recorded in the Control tower

#### Scenario: The model changes again
- **WHEN** Nova's dismissed thread later reports Fable 5.2
- **THEN** a new warning appears for Fable 5.2

#### Scenario: Another thread
- **WHEN** you dismissed Nova's warning and Leo's thread is on Opus 5.5
- **THEN** Leo's warning still shows

### Requirement: Several warnings at once
Two warnings SHALL show whole. From a third, the rest SHALL wait behind "Show N more". The group heading SHALL count
the warnings ("2 warnings").

#### Scenario: Three warnings
- **WHEN** three threads are on unapproved models
- **THEN** two warnings show whole, the third waits behind "Show 1 more", and the heading says "3 warnings"

### Requirement: The office never stops the work
A warning SHALL NOT stop or change the running work. Sending a message to a thread from the office, so that it
switches its own model, is out of scope here and would be its own proposal.

#### Scenario: A warning leaves the work alone
- **WHEN** a warning is showing for Nova
- **THEN** Nova keeps working, and nothing in the office ends or changes her session
