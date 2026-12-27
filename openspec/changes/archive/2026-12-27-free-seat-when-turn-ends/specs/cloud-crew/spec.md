# Spec Delta

## MODIFIED Requirements

### Requirement: The Cloud crew
Cloud work SHALL show as the roster team at their own desks: a cloud thread's main session as the Generalist,
a roster helper as itself. No character SHALL exist only for cloud work. A cloud thread that has finished SHALL
free its teammate as described in "A finished cloud thread frees its seat"; a cloud session that never reports an
ending and is quiet for 30 minutes SHALL stop counting toward its teammate's status and free its teammate too.

#### Scenario: A thread on your phone
- **WHEN** you ask a cloud thread for something from the Claude app on your phone and it starts working
- **THEN** Sam goes to his desk and shows it thinking, then using tools, then Replied

#### Scenario: A helper in the cloud
- **WHEN** a cloud thread hands work to the Reviewer
- **THEN** Priya goes to her desk and works there

#### Scenario: Finished
- **WHEN** a cloud thread has reported back with no question and sent nothing for 2 minutes
- **THEN** its teammate no longer shows it and is free for the next thread

#### Scenario: Gone quiet
- **WHEN** a cloud session has sent nothing for 30 minutes and never reported back
- **THEN** it no longer keeps its teammate busy, and its teammate is free for the next thread
