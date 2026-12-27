## ADDED Requirements

### Requirement: Where the answer is
A For you entry SHALL have one "Show me" button that goes to where the work is: the pull request when the office
knows one, otherwise the Claude thread when it knows that, otherwise the teammate in the office. The office SHALL NOT
guess an address, and the entries SHALL NOT carry a separate "Open the thread" link.

#### Scenario: A pull request is waiting
- **WHEN** Sam opened a pull request and replied, and the office knows which pull request it is
- **THEN** Sam's For you entry has "Show me", and choosing it opens that pull request in a new tab

#### Scenario: Not a pull request
- **WHEN** a cloud thread replied with no pull request known
- **THEN** its entry has "Show me", choosing it opens that thread, and there is no "Open the thread" link

#### Scenario: Both are known
- **WHEN** a thread opened a pull request and the office knows its thread too
- **THEN** "Show me" opens the pull request and a small "Thread" link on the entry opens the thread

#### Scenario: Only a thread is known
- **WHEN** a cloud thread replied without opening a pull request
- **THEN** "Show me" opens the thread, so the thread is still one tap away

#### Scenario: No link known
- **WHEN** a session in your terminal replied and no pull request or thread is known
- **THEN** "Show me" brings up that teammate in the office, and the entry says plainly that there is no link yet (a
  note for For you only, since a Threads panel row simply shows no link)

#### Scenario: The teammate's card
- **WHEN** a cloud thread told the office its thread
- **THEN** the teammate's card still offers "Open the thread"

#### Scenario: Any project
- **WHEN** a thread in a project that is not code, such as email, replies to you
- **THEN** its entry follows the same rules: the thread when there is no pull request

#### Scenario: A look-alike address
- **WHEN** a note names a pull request or thread that is not in the expected shape
- **THEN** it is ignored and the entry falls back as if it were not known

### Requirement: Links on a row of the Threads panel
In the Threads panel, every row SHALL show a pull request as a badge with its number at the top right of the
row, with one "Thread" link beside it. A row with no pull request SHALL show only the "Thread" link. The office
SHALL show only the links it knows, and SHALL NOT add an "Open PR" button or a second button for the same thread.

#### Scenario: A piece of work with a pull request
- **WHEN** a thread has opened pull request 246 and the office knows its thread
- **THEN** its row shows a "PR 246" badge that opens the pull request, with one "Thread" link beside it

#### Scenario: No pull request
- **WHEN** a thread has not opened a pull request
- **THEN** its row shows only a "Thread" link, and no pull request badge

#### Scenario: Nothing known
- **WHEN** the office knows neither a pull request nor a thread for a row
- **THEN** the row shows no link at all
