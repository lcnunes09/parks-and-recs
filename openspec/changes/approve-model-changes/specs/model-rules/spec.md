## Purpose

The team's model rule: every agent works on Sonnet 5.5 unless you said yes to something bigger. Covers each
agent's model, asking before Opus or Fable, your standing approvals, and the alert when something runs on a model
you did not approve.

## ADDED Requirements

### Requirement: The house rule groups the models
The house rule is that everyone works on Sonnet 5.5 and Opus or Fable needs your OK. Models are grouped as allowed
(Sonnet 5.5 and the smaller Haiku) and needing your OK (Opus and Fable, any version). A model the office does not
recognise SHALL count as needing your OK. The office SHALL show the rule through each agent's model chip, alerts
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
When an agent is about to start a helper on Opus or Fable, and you have not approved that model for that agent,
it SHALL stop and ask first. The question SHALL appear in Needs you with the agent's name, the model in plain
words and three buttons: **Approve once**, **Always for <name>** and **Deny**. If the office is closed, the
setting is off, or nobody answers in time, Claude Code SHALL ask you in its own prompt instead; the helper SHALL
never start on that model without a yes.

#### Scenario: Asking
- **WHEN** Leo starts a helper on Opus 5.5 for the first time
- **THEN** Needs you says "Leo wants to use Opus 5.5 for a helper" with Approve once, Always for Leo and Deny

#### Scenario: Deny
- **WHEN** you press Deny
- **THEN** the helper does not start on Opus 5.5 and Leo is told the model was not approved

#### Scenario: Office closed
- **WHEN** the office is not running and Leo starts a helper on Fable
- **THEN** Claude Code shows its own permission prompt, and nothing starts until you answer it

#### Scenario: Sonnet needs no question
- **WHEN** Leo starts a helper on Sonnet 5.5 or Haiku 5.5
- **THEN** nothing is asked and nothing appears in Needs you

### Requirement: Standing approvals
Pressing **Always for <name>** SHALL record a standing approval for that agent and that model, with the date.
The Control tower SHALL list every standing approval in words ("Leo may use Opus 5.5, approved Dec 8") with a
**Remove** button. Removing one SHALL make the next use ask again. **Approve once** SHALL cover only that one
helper.

#### Scenario: Always
- **WHEN** you press Always for Leo on an Opus 5.5 question
- **THEN** Leo's next Opus 5.5 helper starts without asking, and the Control tower lists the approval

#### Scenario: Remove
- **WHEN** you remove "Leo may use Opus 5.5"
- **THEN** Leo's next Opus 5.5 helper asks again

### Requirement: Each agent's model is easy to see
Every Team row SHALL show a small chip with the model the agent is using now in plain words ("Sonnet 5.5"), or
the model it is set to when it is not working. The chip SHALL say in words as well as colour whether the model
follows the rule. The Tokens tab SHALL show each agent's model next to its numbers, and SHALL say that the
office's own fun lines are written by Haiku 5.5 on your separate key.

#### Scenario: Team row
- **WHEN** Iris is working on Sonnet 5.5
- **THEN** her Team row shows a "Sonnet 5.5" chip

#### Scenario: Tokens tab
- **WHEN** you open the Tokens tab
- **THEN** each agent's row names its model, and a note says "Fun lines: Haiku 5.5, on the office's own key"

### Requirement: Alert on a model you did not approve
The office SHALL raise an alert when a session reports a model that needs your OK and you have not approved it
for that agent, or when the roster sets such a model for an agent or shift without your approval. The agent's
chip SHALL turn red and read "Not approved: <model>", the Control tower SHALL show a banner naming the agent and
model, and Needs you SHALL list it with **Approve** and **Keep the rule**.

#### Scenario: A scheduled shift on Fable
- **WHEN** the roster sets Otto's Calendly check to Fable 5.2 and you have not approved it
- **THEN** Otto's chip reads "Not approved: Fable 5.2", the Control tower shows a banner, and Needs you lists it

#### Scenario: A session switched model
- **WHEN** Sam's session reports Opus 5.5 and Sam has no approval for it
- **THEN** Sam's chip turns red with "Not approved: Opus 5.5" and Needs you lists it, while Sam keeps working

#### Scenario: Approve from the alert
- **WHEN** you press Approve on that alert
- **THEN** a standing approval is recorded for Sam and Opus 5.5, and the alert goes away

#### Scenario: Back on the rule
- **WHEN** Sam's next session reports Sonnet 5.5
- **THEN** the alert goes away by itself and the chip reads "Sonnet 5.5"

### Requirement: The office never stops the work
An alert SHALL NOT stop or change the running work. **Keep the rule** SHALL keep the alert open and say where the
model is set, in words, such as "in Otto's scheduled task" or "in this session: use /model".

#### Scenario: Keep the rule
- **WHEN** you press Keep the rule on Sam's Opus 5.5 alert
- **THEN** Sam keeps working, the alert stays, and it says "Change it in this session: use /model"
