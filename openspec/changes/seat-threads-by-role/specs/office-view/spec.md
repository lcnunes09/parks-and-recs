# Spec Delta

## ADDED Requirements

### Requirement: One Threads panel replaces Team and Needs you
The left column SHALL show one Threads panel in place of the separate Needs you and Team lists. Each project SHALL
be a header, listed once, with the project with the most waiting on the owner first. Inside a project, the panel
SHALL list rows that need the owner first, then working rows, then quiet rows, then rows waiting for a teammate.
A row with no role yet SHALL sit in the project's waiting rows, marked "no role yet", with a way to choose a role.

#### Scenario: Projects listed once
- **WHEN** two projects have active work
- **THEN** each appears once as a header, and its rows sit under it without repeating the project name

#### Scenario: Needs you inside the project
- **WHEN** a project has one row that needs the owner and two that are working
- **THEN** the row that needs the owner comes first inside that project

#### Scenario: Two rows from one teammate
- **WHEN** one teammate holds two threads and both need the owner
- **THEN** the panel shows two rows, with no extra "on 2 threads" mark

### Requirement: Projects fold and filter
Each project header SHALL fold and unfold its rows. A filter SHALL let the owner show one project, several or all,
and SHALL default to all. The header SHALL count its own rows that need the owner and its working rows, and the
panel SHALL NOT add a separate summary count.

#### Scenario: Fold a project
- **WHEN** the owner folds a project
- **THEN** its rows are hidden and its header still shows how many need the owner

#### Scenario: Filter to one project
- **WHEN** the owner shows only one project
- **THEN** the other projects are hidden until the owner shows all

### Requirement: The panel grows when something needs the owner
The panel SHALL take the height it needs for every row that waits on the owner, with no cap, and the chat SHALL
shrink to a short strip of at least two lines. When nothing needs the owner, the panel SHALL settle to the working rows.

#### Scenario: Several rows need the owner
- **WHEN** four rows need the owner at once
- **THEN** all four are visible without scrolling the panel, and the chat keeps at least two lines

### Requirement: Free teammates are listed at the bottom
The panel SHALL list free teammates in their own place at the bottom, under "Free", each with a portrait. A link at
the top of the panel SHALL open the teammates page.

#### Scenario: A free teammate
- **WHEN** a teammate has no thread
- **THEN** they appear under "Free" with their portrait and role

### Requirement: A Teammates view on the Board
The Board page SHALL offer a switch between Threads and Teammates. The Teammates view SHALL list every teammate,
free ones last, each with a portrait, their role, what they are on now with its project, their model and their work
tokens today. It SHALL mark hired extras ("Builder, extra") and the thread with no role yet held on Sam. It SHALL
NOT list earlier steps.

#### Scenario: A teammate on a thread
- **WHEN** the owner opens the Teammates view while Leo has a build thread
- **THEN** Leo's row shows the thread, its project, his model and his work tokens

#### Scenario: A hired extra
- **WHEN** an extra builder has been hired
- **THEN** the view lists them as "Builder, extra" until their thread ends

#### Scenario: The phone
- **WHEN** the owner uses the phone
- **THEN** the switch keeps the five tabs, and the Teammates view shows one card per teammate
