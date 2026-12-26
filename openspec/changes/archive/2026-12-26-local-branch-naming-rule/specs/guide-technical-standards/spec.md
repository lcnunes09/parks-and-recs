## MODIFIED Requirements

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

## ADDED Requirements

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
