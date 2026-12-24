# Spec Delta

## ADDED Requirements

### Requirement: The card offers "Show under" when the name is taken
A project card SHALL offer "Show under <project>" beside renaming, and a rename refused because the name is taken
SHALL point to it. A project with others shown under it SHALL say so and offer Undo.

#### Scenario: Taken name
- **WHEN** the owner types a name another project already shows
- **THEN** the card says the name is taken and offers to show the project under that one

### Requirement: A row with no title shows a stand-in
A row with no title and a known role SHALL show "<Role>: <feature in words>" (or the role alone when there is no
feature) in place of "no title", and SHALL keep the quiet "Needs fixing" line. A real title SHALL always win.

#### Scenario: Reviewer thread without a title
- **WHEN** a Reviewer thread's feature is `review-pr-401` and no title was read
- **THEN** the row reads "Reviewer: review pr 401" with the quiet line "Needs fixing: no title"

### Requirement: Connections says which rules version a cloud project follows
Where a cloud project's threads report the guide version, the Connections card SHALL say that version and whether it is
current; otherwise it SHALL say the office cannot tell.

#### Scenario: Behind
- **WHEN** a project's threads report version 5 and the current version is 8
- **THEN** its row says "version 5, behind" and offers Copy
