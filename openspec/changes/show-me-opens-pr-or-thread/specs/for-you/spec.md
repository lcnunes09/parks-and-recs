## MODIFIED Requirements

### Requirement: Where the answer is
A For you entry and a Needs you entry SHALL have one "Show me" button that goes to where the work is. When the
office knows a pull request for the work, "Show me" SHALL open that pull request. Otherwise, when the office
knows the Claude thread the work is in, it SHALL open that thread. The entries SHALL NOT carry a separate
"Open the thread" link. When the office knows both, "Show me" SHALL open the pull request and a small "Thread"
link SHALL still open the thread. When it knows neither, "Show me" SHALL bring up the teammate in the office and
the entry SHALL say plainly that there is no link yet; the office SHALL NOT guess an address. The teammate's
card SHALL still offer "Open the thread" for a cloud thread that told the office its thread.

#### Scenario: A pull request is waiting
- **WHEN** Sam opened a pull request and replied, and the office knows which pull request it is
- **THEN** Sam's For you entry has "Show me", and choosing it opens that pull request in a new tab

#### Scenario: Not a pull request
- **WHEN** a cloud thread asks you a question or waits for an approval and no pull request is known
- **THEN** its entry has "Show me", choosing it opens that thread, and there is no "Open the thread" link

#### Scenario: Both are known
- **WHEN** a thread opened a pull request and the office knows its thread too
- **THEN** "Show me" opens the pull request and a small "Thread" link on the entry opens the thread

#### Scenario: Only a thread is known
- **WHEN** a cloud thread replied without opening a pull request
- **THEN** "Show me" opens the thread, so the thread is still one tap away

#### Scenario: No link known
- **WHEN** a session in your terminal replied and no pull request or thread is known
- **THEN** "Show me" brings up that teammate in the office, and the entry says there is no link yet

#### Scenario: Any project
- **WHEN** a thread in a project that is not code, such as email, asks you something
- **THEN** its entry follows the same rules: the thread when there is no pull request

#### Scenario: A look-alike address
- **WHEN** a note names a pull request or thread that is not in the expected shape
- **THEN** it is ignored and the entry falls back as if it were not known

## ADDED Requirements

### Requirement: The same links wherever a piece of work is listed
Wherever the office lists a piece of work with its links, including the Threads panel that brings Team and Needs
you together, a pull request SHALL show as a badge with its number at the top right of the entry, and one
"Thread" link SHALL sit beside it. An entry with no pull request SHALL show only the "Thread" link. The office
SHALL show only the links it knows, and SHALL NOT add an "Open PR" button or a second button for the same thread.

#### Scenario: A piece of work with a pull request
- **WHEN** a thread has opened pull request 246 and the office knows its thread
- **THEN** its entry shows a "PR 246" badge that opens the pull request, with one "Thread" link beside it

#### Scenario: No pull request
- **WHEN** a thread has not opened a pull request
- **THEN** its entry shows only a "Thread" link, and no pull request badge

#### Scenario: Nothing known
- **WHEN** the office knows neither a pull request nor a thread for an entry
- **THEN** the entry shows no link at all
