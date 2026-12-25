# Spec Delta

## ADDED Requirements

### Requirement: A short connection problem does not stop a release
Rosa SHALL give every read from GitHub a time limit and try it again a couple of times, quickly, before she gives up.
She SHALL never repeat, on her own, the step that creates or publishes a release.

#### Scenario: One request fails once
- **WHEN** one of the reads before publishing fails once and works on the second try
- **THEN** the release carries on and the owner sees no stop

#### Scenario: GitHub keeps failing
- **WHEN** a read fails on every try
- **THEN** Rosa publishes nothing, saves a draft if she can, and the card says why

#### Scenario: Publishing is not repeated
- **WHEN** creating the release fails for a network reason
- **THEN** Rosa does not try to publish it again by herself

### Requirement: A stop says the real reason
When Rosa cannot reach GitHub, the card and the History SHALL say the reason in plain words, such as "GitHub did not
answer in time", "this computer could not find github.com" or "the connection was reset", never only "fetch failed".

#### Scenario: Timed out
- **WHEN** GitHub does not answer within the time limit on every try
- **THEN** the card reads "Rosa published nothing. GitHub did not answer in time."

#### Scenario: Not found
- **WHEN** this computer cannot find github.com
- **THEN** the card says so, and the History records the same reason

#### Scenario: Reason unknown
- **WHEN** the reason cannot be told
- **THEN** the card says "GitHub could not be reached" and never shows a bare technical message

### Requirement: Release re-checks only that the main line has not moved
When the owner presses Release, Rosa SHALL confirm that the main line is still the commit the owner approved, and
SHALL stop and ask again if it moved. The full checks stay on the card and are re-run by **Check again**.

#### Scenario: Unchanged
- **WHEN** the main line is the approved commit
- **THEN** Rosa goes ahead and publishes

#### Scenario: Moved
- **WHEN** the main line moved after the owner's press
- **THEN** Rosa publishes nothing and the card asks again

### Requirement: A stopped card does not show old checks as current
When a release stops because GitHub could not be reached, the card SHALL show when its checks were last read and
SHALL NOT show them as passing now.

#### Scenario: Stopped after a good read
- **WHEN** the card was ready, then the press stopped because GitHub did not answer
- **THEN** the checks show as "read at <time>", and the owner can choose Check again
