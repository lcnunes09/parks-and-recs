# Spec Delta

## Purpose
Sessions in every project are told to follow a few short habits that keep token use low, and the owner can read why
each habit exists and what it does not promise.

## ADDED Requirements

### Requirement: The standing rules carry five lean habits
The standing rules that the setup offers to add to the owner's personal instructions SHALL end with five short habits
that keep conversations small and send routine work to lighter models, in the exact words of the first scenario.

#### Scenario: The five habits
- **WHEN** the owner reads the standing rules
- **THEN** after the rules already there, the last five lines are exactly these, in this order:
  1. "Start each separate task in a new thread. When a thread has finished its task, do not carry on into unrelated work in it."
  2. "Use the lightest model the owner has approved for the job: routine edits, lookups and writing on the lighter models, and the strongest model only for design, review and risky work."
  3. "Give wide searches, long test runs and long logs to a helper, so only a short summary comes back to the main thread."
  4. "Search first, then read only the part of a file you need, not the whole file."
  5. "Use low effort for mechanical tasks and keep high effort for planning and hard problems."

#### Scenario: The setup shows the habits before asking
- **WHEN** the setup reaches the question "Add the standing rules? [y/N]"
- **THEN** the list shown above that question ends with the five habits, each on its own line in the words of the first scenario above

#### Scenario: A session reads the habits
- **WHEN** the owner has added the standing rules and starts a session in any project on this computer
- **THEN** the session's personal instructions list the five habits, each in the words of the first scenario above

#### Scenario: The cloud paste text carries the habits
- **WHEN** the owner opens the text to paste into a cloud project from the Connections card
- **THEN** that text ends with the same five habits, in the words of the first scenario above

### Requirement: Updating the rules asks first
When the owner's personal instructions hold the standing rules but not the current words, the update SHALL show the
lines that are new and ask before changing them. It SHALL change nothing outside the marked block.

#### Scenario: Saying yes
- **WHEN** the owner has the standing rules without the five habits, runs the update, and answers yes to "Update the standing rules? [y/N]"
- **THEN** the marked block holds the current rules, there is still only one block, her other lines are unchanged, and the update says "Updated the standing rules."

#### Scenario: Saying no
- **WHEN** the owner answers no to "Update the standing rules? [y/N]"
- **THEN** the block stays as it was and the update says "The standing rules were left as they are."

#### Scenario: Already current
- **WHEN** the owner runs the update and the block already holds the current rules
- **THEN** the update asks nothing about the rules and changes nothing

#### Scenario: A damaged block is left alone
- **WHEN** only one of the two marker lines can be found
- **THEN** the update changes nothing and says "The managed block in your personal Claude instructions is incomplete, so it was left untouched."

### Requirement: This project follows the habits and explains them
The project's own instructions SHALL tell every session here, local or cloud, to follow the five lean habits and name
the page that explains them. That page SHALL give each habit in the same words, say in plain language why it saves
tokens, and say what the habits do not promise.

#### Scenario: A session starts in this project
- **WHEN** a session starts in Parks & Recs, with or without the owner's personal instructions
- **THEN** its project instructions tell it to follow the lean token habits and name the page that explains them

#### Scenario: Reading the explanation
- **WHEN** the owner opens the page
- **THEN** it lists the five habits in the words of the first scenario above, gives one plain sentence of why for each, and states that no saving is promised and that the owner can check it in the Tokens tab
