## ADDED Requirements

### Requirement: Feature step chips and status pills are readable in dark mode
On the Projects tab, every feature step chip and status pill SHALL use theme-aware colors with clear text
contrast in both light mode and dark mode. No chip or pill SHALL render with a glaring white background or
faint text in dark mode.

#### Scenario: Viewing Projects tab in dark mode
- **WHEN** the owner views a project card with feature step chips ("Not yet", "done", "working", "Waiting for your OK", "Ready for ...") in dark mode
- **THEN** every chip and pill uses dark-mode surface and foreground colors with readable contrast

#### Scenario: Viewing Projects tab in light mode
- **WHEN** the owner views a project card with feature step chips and status pills in light mode
- **THEN** every chip and pill keeps readable contrast and clear visual tone with its mark

### Requirement: Grouped repositories show paired Undo buttons and aggregate their features
When one or more repositories are grouped under a parent project card with "Show under", each grouped
repository SHALL be displayed with its own directly paired Undo control so there is no ambiguity about which
repository will be ungrouped. Every feature belonging to a grouped repository SHALL appear inside the parent
project's feature list.

#### Scenario: Two repositories grouped under one parent project
- **WHEN** two repositories are shown under a parent project card
- **THEN** each repository is rendered alongside its own individual Undo button rather than a shared list followed by unlabelled Undo buttons

#### Scenario: Undoing one grouped repository
- **WHEN** the owner clicks Undo next to one specific grouped repository
- **THEN** only that repository returns to its own card and the other remains grouped under the parent

#### Scenario: Features from grouped repositories appear in the parent card
- **WHEN** a grouped repository has features and the owner opens the parent project card
- **THEN** those features are listed inside the parent project card instead of disappearing

#### Scenario: Grouped feature names its source repository
- **WHEN** a feature listed on a parent project card came from a grouped repository
- **THEN** the feature indicates which repository it came from so the owner can tell them apart

### Requirement: Projects can be hidden and restored without deleting data
The owner SHALL be able to hide any project card from the main Projects grid using a **Hide** control.
Hiding a project SHALL NOT delete any historical activity data. Hidden projects SHALL appear in a collapsed
**Hidden projects** section where each can be restored with an **Unhide** button. Hide and restore choices
SHALL persist across restarts and update live across every open office window.

#### Scenario: Hiding a stale or catch-all project
- **WHEN** the owner presses Hide on a project card (such as "Other work" or a scratch project)
- **THEN** the card disappears from the main Projects grid and appears inside the collapsed Hidden projects section

#### Scenario: Restoring a hidden project
- **WHEN** the owner expands Hidden projects and presses Unhide on a hidden project
- **THEN** the project returns to the main Projects grid with all its features and history intact

#### Scenario: Hidden projects sync live across open windows
- **WHEN** two office windows are open and the owner hides or restores a project in one window
- **THEN** the other window updates immediately without refreshing

#### Scenario: Hidden projects persist across restart
- **WHEN** the owner hides a project and the office restarts
- **THEN** that project remains hidden until the owner restores it

### Requirement: Feature step chips show friendly names for extra teammates
When a feature step references an extra teammate who is no longer on the live roster, step chips and feature
labels SHALL show that teammate's friendly display name instead of a raw internal identifier.

#### Scenario: Departed extra teammate on a feature step
- **WHEN** a feature step names a departed extra teammate whose identifier carries an internal prefix
- **THEN** the step chip displays the friendly name (for example, "Nova") and never shows the raw prefixed identifier
