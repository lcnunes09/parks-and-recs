# Spec Delta

## ADDED Requirements

### Requirement: A thread proposes a specific teammate when no role fits
The shared rules SHALL tell every thread that, when none of the eight roles fits the work, it proposes one specific
new teammate (name, job in a few words, where it runs, model and project) through the introduction step, tells the
owner what it proposed, and carries on as Generalist until the owner hires it. Generalist SHALL remain the answer
only for work that is unclear, not for work that is clear but has no fitting role. A thread SHALL NOT hire anyone;
only the owner's Hire does.

#### Scenario: Clear work, no fitting role
- **WHEN** a thread's work is clearly neither one of the eight roles (for example making video thumbnails)
- **THEN** the rule tells it to propose a specific teammate for that job and to say so to the owner
- **AND** it starts as Generalist until the teammate is hired

#### Scenario: Unclear work
- **WHEN** the work is not clear enough to name a job
- **THEN** the rule tells it to use Generalist and work out the job first

#### Scenario: Proposing is not hiring
- **WHEN** a thread has proposed a teammate
- **THEN** nothing appears in the office and no thread is moved before the owner presses Hire

#### Scenario: The list stays at its cap
- **WHEN** the shared rules are counted
- **THEN** there are no more lines than the cap, because two rules about green checks were joined into one

### Requirement: The guide says what a hire can and cannot do
The guide SHALL say that a hired teammate can take threads that name its job, one at a time, that a busy one makes
the thread wait, that an extra of a hired teammate is never made, and that a suggestion is an introduction the owner
approves.

#### Scenario: A project reads the section
- **WHEN** an agent reads "Adding an agent"
- **THEN** it learns it may suggest a teammate for work no role fits, and what happens next

#### Scenario: A project is behind
- **WHEN** a project follows the previous guide version
- **THEN** the change list says what changed and that it pastes the new block once the owner agrees
