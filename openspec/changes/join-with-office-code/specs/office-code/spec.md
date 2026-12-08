## ADDED Requirements

### Requirement: An office has one office code
An office that shares through a relay SHALL have one office code: a short piece of text you can copy. The code
SHALL be made when sharing is first turned on, and SHALL be shown in the office and in a terminal command, on
the owner's own computer only.

#### Scenario: Finding the code
- **WHEN** the owner opens the Control tower on an office that shares
- **THEN** an "Office code" card shows the code hidden, with Show and Copy buttons

#### Scenario: An office that does not share
- **WHEN** an office has no relay
- **THEN** it has no office code, and the Office code card says so and how to turn sharing on

#### Scenario: Showing for a short time
- **WHEN** the owner presses Show
- **THEN** the code appears, and hides again by itself after 30 seconds

#### Scenario: Copying without showing
- **WHEN** the owner presses Copy while the code is hidden
- **THEN** the code is copied and stays hidden, and the card says it stays on the clipboard until something else is copied

#### Scenario: On a phone
- **WHEN** the office is opened on a phone
- **THEN** the card appears without Show or Copy and says to open the office on the computer to see the code

### Requirement: A new computer joins with a code or starts its own
Setup on a new computer SHALL ask for an office code, and SHALL let you press Enter to start its own office. With
no code, the computer SHALL work on its own and ask nothing about a relay. A computer that already has its
answer SHALL NOT be asked again.

#### Scenario: Joining with a code
- **WHEN** you paste a valid office code during setup
- **THEN** the computer asks to join that office and says it is waiting for approval

#### Scenario: Starting its own
- **WHEN** you press Enter instead of pasting a code
- **THEN** the computer starts its own office and says how to join one later

#### Scenario: Joining later
- **WHEN** you run setup again with `--ask-skipped` and paste a code
- **THEN** the computer asks to join, and keeps what it already has

### Requirement: The code is a secret
The office code SHALL be treated like a password. It SHALL be hidden until you ask to see it, typed or pasted at a
hidden prompt, and never written to the project, logs, chat lines, shared notes, pull requests or any message the
office sends.

#### Scenario: Pasting at setup
- **WHEN** you paste the code at the setup prompt
- **THEN** nothing shows on screen and the code is not repeated in the setup's report

### Requirement: Approving a computer that joins
By default, a computer that enters the office code SHALL join only after the owner approves it. The owner's office
SHALL show a "Needs you" item, drawn in the Threads panel as a "Join requests" row, naming the computer, saying
the name comes from that computer and is not checked, with Approve and Refuse on the row. Until approved, the computer SHALL see
and share nothing of that office. The owner SHALL be able to switch approval off, with a switch on the Office code card.

#### Scenario: Approve
- **WHEN** the owner approves "Work-PC wants to join your office"
- **THEN** Work-PC joins, appears in the shared office, and the item leaves "Needs you" with no line in Chat

#### Scenario: Refuse
- **WHEN** the owner refuses it
- **THEN** Work-PC stays on its own office and says the owner said no, the item leaves "Needs you", and the code still works for others

#### Scenario: Nobody answers
- **WHEN** the owner does not answer
- **THEN** the computer keeps waiting and sees nothing of the office, and after a day the request ends: the item leaves "Needs you" and the computer says nobody answered and how to ask again

#### Scenario: Approval switched off
- **WHEN** the owner has switched approval off
- **THEN** a computer that enters a valid code joins at once, and the owner is told it joined with one quiet information line, not a "Needs you" item

### Requirement: A wrong code does no harm
A mistyped, old or unknown code SHALL change nothing and say so in plain words.

#### Scenario: Wrong code
- **WHEN** you paste a code that is not valid
- **THEN** setup says "That code didn't work" and to check that all of it was copied, saves nothing, and asks again or lets you press Enter; a mistyped, old or unknown code gets the same words

### Requirement: Replacing a leaked code
The owner SHALL be able to make a new code, which stops the old one at once while computers that already joined
keep working. The owner SHALL also be able to change the keys, which locks out every other computer until each
joins again with the new code, while the owner's own computer carries on.

#### Scenario: New code
- **WHEN** the owner makes a new code
- **THEN** the old code no longer works, and joined computers carry on

#### Scenario: Lost computer
- **WHEN** the owner changes the keys
- **THEN** every other computer stops sharing until it joins again with the new code and is approved, and the owner's computer carries on
