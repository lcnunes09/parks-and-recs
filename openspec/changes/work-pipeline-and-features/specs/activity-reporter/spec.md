# Spec Delta

## ADDED Requirements

### Requirement: The feature, from the branch
When a main session works in a repository on a branch with a topic after its kind (for example fix/safari-export),
its notes SHALL carry that topic as the feature name. Only the topic SHALL leave the session, as letters, numbers
and dashes, at most 60 characters. A branch with no topic, or with anything else in it, SHALL send no feature.

#### Scenario: A named branch
- **WHEN** a session works on the branch spec/show-questions-in-needs-you
- **THEN** its notes carry the feature show-questions-in-needs-you and nothing else from the branch name

#### Scenario: An odd branch name
- **WHEN** a session works on a branch whose topic has spaces or other characters
- **THEN** its notes carry no feature
