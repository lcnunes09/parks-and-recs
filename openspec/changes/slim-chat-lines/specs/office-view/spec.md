# Spec Delta

## ADDED Requirements

### Requirement: The chat strip keeps two messages
When the Threads panel grows for threads that wait on you, Chat SHALL shrink to a strip made of its header, its
filters and the newest two messages, still following the newest line, and "↓ N new" SHALL fit inside the strip. A
group heading such as "at the café" SHALL NOT count as a message. This replaces "at least two lines" in the
panel-makes-room requirement.

#### Scenario: Many waiting
- **WHEN** six threads wait on you and the log holds a café talk and many work lines
- **THEN** the strip shows its header, filters and the newest two messages, not two lines of a heading and one message

#### Scenario: Nothing waits
- **WHEN** no thread waits on you
- **THEN** Chat takes back the room the panel no longer needs

### Requirement: Tapping a thread row picks its teammate
Tapping a row in the Threads panel SHALL unfold its steps and also pick the teammate who holds it, so their speech
bubble shows in the room. A link on the row (the pull request badge or the Thread link) SHALL do only its own
action.

#### Scenario: Tapping a row
- **WHEN** you tap the row of a thread Priya holds
- **THEN** its steps unfold and Priya is the picked teammate, with her bubble in the room

#### Scenario: Tapping the Thread link
- **WHEN** you tap the Thread link on that row
- **THEN** the thread opens and the row neither unfolds nor picks anyone

### Requirement: Rows read picture, name, role, model
A teammate on a panel row SHALL read, in this order, portrait, name, role, model. The step trail that opens under a
row SHALL read Agent | Role | Model.

#### Scenario: A row
- **WHEN** Priya holds a thread as Reviewer on Sonnet 5.5
- **THEN** the row shows her portrait, then Priya, then Reviewer, then Sonnet 5.5
