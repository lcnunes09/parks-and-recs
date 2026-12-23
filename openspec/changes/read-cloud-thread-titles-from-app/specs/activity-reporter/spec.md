# Spec Delta

## ADDED Requirements

### Requirement: A cloud thread's title can be read from the app
For a cloud thread with no title from the note or the first message, the reporter SHALL ask the app for that one
thread's title, using only the credentials the cloud environment already gives that thread, and SHALL use the answer
as the title under the same plain one-line, 80-character rule as every other title. The app's title SHALL come after
the title on the note and the `Thread title:` line in order, and SHALL replace an earlier app title when the app's name
changes.

#### Scenario: Thread started from the owner's message
- **WHEN** a cloud thread has no title line and its notes carry no title, and the app has a title for it
- **THEN** that title is sent from the next note on

#### Scenario: Renamed in the app
- **WHEN** the app's title for a thread changes
- **THEN** the new title is sent after the thread's next Stop

#### Scenario: A title already known
- **WHEN** the note carries a title or the first message has a `Thread title:` line
- **THEN** the app is not asked

#### Scenario: Local session
- **WHEN** the session is not a cloud session
- **THEN** the app is never asked

### Requirement: When the app cannot be reached, nothing is invented and nothing is slowed
When the app does not answer, refuses the reporter, or answers without a plain title, the reporter SHALL send no
title, SHALL still send the note, SHALL wait no more than 2 seconds for the answer, and SHALL ask at most 3 times for a
thread with no title (then once after each Stop). The first failure for a thread SHALL be written once to the
reporter's own local log with the host and status only and SHALL NOT be sent to the office.

#### Scenario: Refused
- **WHEN** the app refuses the request
- **THEN** the thread's row shows "Needs fixing: no title" as before and the note is sent without delay beyond the wait

#### Scenario: Slow answer
- **WHEN** the app takes longer than 2 seconds
- **THEN** the ask is dropped and the note is sent

#### Scenario: Not asked again and again
- **WHEN** three asks for a thread found no title
- **THEN** the reporter asks again only after the thread's next Stop

### Requirement: Asking the app sends and keeps only the title
The reporter SHALL keep only the title from the app's answer, SHALL NOT store, log or send the credential or any
other part of the answer, and SHALL refuse to send the request to any host other than the one named in the reporter's
own allow-list.

#### Scenario: Answer with more fields
- **WHEN** the app's answer holds a status, a model and other fields besides the title
- **THEN** only the title leaves the cloud environment

#### Scenario: Error text
- **WHEN** a request fails
- **THEN** no credential appears in any note, local log line or error message

#### Scenario: Unlisted host
- **WHEN** the address to ask would point to a host not in the allow-list
- **THEN** no request is made
