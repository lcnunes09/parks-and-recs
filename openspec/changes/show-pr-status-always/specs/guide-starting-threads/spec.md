# Spec Delta

## ADDED Requirements

### Requirement: The guide asks the Reviewer to name the pull request it reviews
The guide's text and the Reviewer's own instructions SHALL ask a Reviewer thread to name the pull request it
reviews in the notes it sends, so the office can show that pull request on the Review step and later steps. The
shared rules block SHALL NOT change for this, and the guide version SHALL NOT be raised.

#### Scenario: A Reviewer starts
- **WHEN** a Reviewer thread starts on a pull request and reads the guide
- **THEN** the guide tells it to name that pull request in its notes

#### Scenario: The rules block is unchanged
- **WHEN** this change is built
- **THEN** the shared rules block has the same lines and the same guide version as before, and a project that pasted the block has nothing to paste again
