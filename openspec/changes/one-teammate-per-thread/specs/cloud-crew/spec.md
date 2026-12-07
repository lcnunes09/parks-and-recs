# Spec Delta

## MODIFIED Requirements

### Requirement: The Cloud crew
Each active cloud thread SHALL show on its own teammate, at that teammate's desk, with an "In the cloud" chip
and a card that says where the work runs. A cloud thread quiet for 30 minutes SHALL free its teammate.

#### Scenario: A thread on your phone
- **WHEN** you ask a cloud thread for something from the Claude app on your phone and it starts working
- **THEN** a free teammate shows it thinking, then using tools, then Replied, with the "In the cloud" chip

#### Scenario: Gone quiet
- **WHEN** a cloud thread has sent nothing for 30 minutes
- **THEN** its teammate no longer shows it and is free for the next thread
