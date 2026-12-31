## ADDED Requirements

### Requirement: Threads with an open pull request stay in the active list
A finished, answered, or waiting thread row that has at least one linked pull request still open (whether
checks are pending, checks are failing, or it is waiting for the owner to merge) SHALL stay visible in the
active Threads list and SHALL NOT be moved to the Archive by any quiet timer. This rule SHALL apply uniformly
across Claude, Codex, and Antigravity.

#### Scenario: Answered thread with an open pull request after two minutes
- **WHEN** a thread finishes replying, goes quiet for longer than two minutes, and has a linked pull request that is still open
- **THEN** the thread stays visible in the active Threads list and does not move to the Archive

#### Scenario: Waiting thread with an open pull request after quiet hours
- **WHEN** a thread is waiting on the owner or a teammate and has a linked pull request that is still open beyond the usual quiet timeout
- **THEN** the thread stays visible in the active Threads list and does not move to the Archive

#### Scenario: Multiple linked pull requests where one is still open
- **WHEN** a row has two linked pull requests, one merged and one still open, and has been quiet past the reply grace period
- **THEN** the row stays visible in the active Threads list until the open pull request is also merged or closed

#### Scenario: Answered thread whose pull request was merged or closed
- **WHEN** every linked pull request for a quiet thread row is merged or closed
- **THEN** the row moves to the Archive with the merged or closed reason as before

#### Scenario: Answered thread with no linked pull request
- **WHEN** a thread finishes replying, goes quiet for two minutes, and has no linked pull request
- **THEN** the existing two-minute reply grace moves it to the Archive as before
