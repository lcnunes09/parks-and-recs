# Spec Delta

## ADDED Requirements

### Requirement: The card offers "Show under" when the name is taken
A project card SHALL offer "Show under <project>" beside renaming, and a rename refused because the name is taken
SHALL point to it. A project with others shown under it SHALL say so and offer Undo.

#### Scenario: Taken name
- **WHEN** the owner types a name another project already shows
- **THEN** the card says the name is taken and offers to show the project under that one

### Requirement: A thread with no title shows a stand-in
A row of a thread that belongs to no feature, has no title and has a known role other than Generalist SHALL show that role
in place of "no title", and SHALL keep the quiet "Needs fixing" line. A real title SHALL always win. A row of a feature
keeps its readable feature name.

#### Scenario: Reviewer thread without a title
- **WHEN** a Reviewer thread with no feature has no title
- **THEN** the row reads "Reviewer" with the quiet line "Needs fixing: no title"

#### Scenario: Feature row without a title
- **WHEN** a feature's row has no title
- **THEN** it shows the feature's name in words, as before

### Requirement: Connections says which rules version a cloud project follows
Where a cloud project's threads report the guide version, the Connections card SHALL say that version and whether it is
current; otherwise it SHALL say the office cannot tell.

#### Scenario: Behind
- **WHEN** a project's threads report version 5 and the current version is 8
- **THEN** its row says "version 5, behind" and offers Copy
