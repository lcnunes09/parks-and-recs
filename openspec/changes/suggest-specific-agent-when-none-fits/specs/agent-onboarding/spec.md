# Spec Delta

## ADDED Requirements

### Requirement: An introduction can say it was suggested from a thread
An introduction SHALL be able to carry the feature topic of the thread that suggested the teammate. A suggestion
SHALL go through the same card, checks, limits and owner approval as any introduction, and SHALL be marked on the
card "Suggested from a thread in <project>".

#### Scenario: A thread suggests a teammate
- **WHEN** an introduction carries a feature topic
- **THEN** the Hire card shows the topic and the "Suggested" mark, and nothing is drawn until Hire

#### Scenario: A plain introduction
- **WHEN** an introduction has no topic
- **THEN** it behaves exactly as before

#### Scenario: An unsafe topic
- **WHEN** the topic is not a plain short line
- **THEN** only the topic is dropped and the rest of the introduction is judged as usual

### Requirement: A hired teammate's job is a role for threads
A hired teammate's job SHALL be usable as a thread's role. The card SHALL say so before the owner hires.

#### Scenario: Hire card wording
- **WHEN** a suggested hire is shown
- **THEN** the card says threads naming this job will be seated on this teammate, one at a time

#### Scenario: Let go
- **WHEN** the owner lets the teammate go
- **THEN** its past threads keep their history and new threads naming the job are treated as having no role
