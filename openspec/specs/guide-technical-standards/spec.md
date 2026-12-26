# guide-technical-standards Specification

## Purpose

The public guide holds a short technical section that any project can follow, so commit messages and pull request
titles read the same across projects. A project with its own conventions raises the differences instead of being
overwritten.

## Requirements

### Requirement: The guide has a Technical standards section
The guide SHALL have a short section named "Technical standards" that gives the Conventional Commits format for commit
messages and for pull request titles, and lists the other agreed standards one line each.

#### Scenario: Reading the commit format
- **WHEN** an agent or the owner reads the section
- **THEN** it shows the form "type(scope): summary" with the scope optional and the summary in the imperative and under 72 characters
- **AND** it lists the types feat, fix, docs, refactor, perf, test, build, ci and chore
- **AND** it gives one example with a scope and one without

#### Scenario: The same format for titles
- **WHEN** an agent opens a pull request
- **THEN** the section tells it to give the pull request the same form as a commit message

#### Scenario: A breaking change
- **WHEN** a change breaks what users or other projects rely on
- **THEN** the section says to put "!" after the type or scope and to explain the break in the message body

#### Scenario: The other standards stay short
- **WHEN** the owner reads the rest of the section
- **THEN** it lists branch names, tests first, small pull requests and checks passing before a pull request is marked ready, each in one line
- **AND** each line points to the guide section that already says it instead of repeating it
- **AND** it says the owner can add a standard later through a change to the guide

### Requirement: A project with its own conventions raises differences
The guide SHALL tell an agent in a project that already has its own conventions to report each difference from the
technical standards to the owner and never to overwrite the project's way.

#### Scenario: The project has its own commit style
- **WHEN** an agent compares a project's conventions with the technical standards
- **THEN** each difference appears in the adoption report's "conflicts" group with a recommendation
- **AND** nothing is changed until the owner answers

#### Scenario: The owner keeps a difference
- **WHEN** the owner keeps the project's own convention
- **THEN** the project's block names it under "Differences kept on purpose"
- **AND** later guide checks do not raise that difference again

#### Scenario: Past history
- **WHEN** a project adopts the standards
- **THEN** the standards apply to new commits and pull requests only
- **AND** no existing commit or pull request is rewritten

#### Scenario: A project with no convention
- **WHEN** a project has no convention for commit messages
- **THEN** the agent recommends the standard and may suggest a check that rejects badly formed titles
- **AND** it adds nothing to the project without the owner's sign-off

### Requirement: The shared rules point to the section
The shared rules SHALL carry one line that tells sessions to follow the guide's Technical standards and raise
differences, and the list SHALL stay at no more than 18 lines. The same line SHALL say that branches are named
`<type>/<topic>`, that a session running on the owner's own computer is local even when the app names a branch for
it and so creates its own `<type>/<topic>` branch instead of reusing the app's name, and that only a cloud thread
keeps the name the app gave it.

#### Scenario: The pointer line
- **WHEN** the owner reads the shared rules
- **THEN** one line says to follow the Technical standards section of the guide, naming Conventional Commits for commit messages and pull request titles and `<type>/<topic>` for branches
- **AND** it says that a project's own conventions are raised with the owner, not overwritten

#### Scenario: A local session with an app-named branch
- **WHEN** a session runs on the owner's own computer and the app has named a branch for it
- **THEN** the rules tell it to create its own branch named `<type>/<topic>`, for example `feat/...`, `fix/...` or `docs/...`, and not to reuse the app's name

#### Scenario: A cloud thread
- **WHEN** a thread runs in a cloud environment and the app has named its branch
- **THEN** the rules tell it to keep that name

#### Scenario: The list stays at 18
- **WHEN** the branch rule is added
- **THEN** it is part of the existing pointer line and the list holds 18 lines in total

#### Scenario: Green checks stay covered
- **WHEN** the owner reads the shared rules
- **THEN** one line says that when the owner says a pull request is already green the agent re-checks at once, never relies on an earlier status and never asks the owner to check
- **AND** the list holds 18 lines in total

#### Scenario: Every copy matches
- **WHEN** the setup, the Connections card text for cloud projects, the guide's copy block and the text the rules command prints are compared
- **THEN** all hold the same rules as the list, including the pointer line with the branch rule

#### Scenario: The permanent line is unchanged
- **WHEN** projects fetch their rules by one permanent line
- **THEN** the branch rule travels in the fetched rules and the permanent line and its fixed rules are as before

### Requirement: Projects learn the section exists
The guide's version SHALL go up by one with this change, and its change list SHALL gain an entry that names the
Technical standards section, so a project that follows the guide sees it is behind.

#### Scenario: A project is behind
- **WHEN** a session reads the guide and its version is newer than the one the project's instructions record
- **THEN** the change list names the Technical standards section and what the project does about it

#### Scenario: The version is shown everywhere
- **WHEN** the owner reads the top of the guide, the first line of the copy block and the change list
- **THEN** all three show the same new number

### Requirement: The teammates carry the convention
The definitions of the Spec writer, Builder, Reviewer and Release keeper SHALL each hold one line that says to use the
project's own convention if it has one, otherwise the guide's Technical standards, and to raise differences with the
owner.

#### Scenario: A local project hands work to a teammate
- **WHEN** the owner's computer has the team's helpers linked and a local project asks the Builder to work
- **THEN** the Builder uses the project's own commit and pull request title convention if it has one
- **AND** otherwise follows the guide's Technical standards and reports each difference to the owner

#### Scenario: The Reviewer checks titles
- **WHEN** the Reviewer reviews a pull request
- **THEN** it checks that the title and the commit messages follow the convention in force for that project

#### Scenario: An update reaches linked projects
- **WHEN** the owner updates the office
- **THEN** every local project that already reaches the helpers sees the new line without any step of its own

#### Scenario: Cloud projects
- **WHEN** a thread runs in a cloud project
- **THEN** it does not read the linked helpers or the personal instructions file
- **AND** it follows the convention only through the block committed into that project's own instructions

### Requirement: The branch rule raises the guide version
The guide's version SHALL go up by one with this change, and its change list SHALL gain an entry that names the
branch rule for local sessions, so a project that follows the guide sees it is behind. The number SHALL be the next one
after the version on the main branch when the change is built.

#### Scenario: A project is behind
- **WHEN** a project follows an earlier version
- **THEN** the change list says local sessions now name their own `<type>/<topic>` branch and the project replaces its rules with the current ones once the owner agrees

#### Scenario: The version is shown everywhere
- **WHEN** the owner reads the top of the guide, the first line of the copy block and the change list
- **THEN** all three show the same new number
