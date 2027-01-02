# Proposal: Projects page polish, grouped features, and hiding stale projects

## Why

Four everyday problems make the **Projects** tab harder to read and manage:

1. **Unreadable chips in dark mode.** Feature step tags and status pills show bright white or pastel
   backgrounds with faint text in dark mode.
2. **Grouped projects lose their features and have confusing Undo buttons.** When you group two repositories
   under one parent project card, the Undo buttons sit side by side after a comma-separated list so you
   cannot tell which Undo removes which repository — and the features from those grouped repositories vanish
   from the parent card.
3. **No way to hide stale or catch-all projects.** Projects such as "Other work" or scratch folders stay on
   the Projects tab for 30 days even when you are done looking at them.
4. **Raw extra-teammate identifiers leak into step chips.** When an extra teammate is no longer on the live
   roster, step chips display a raw internal identifier instead of that teammate's friendly name.

## What Changes

- **Readable tags and pills in both light and dark mode.** Every feature step chip and status pill on the
  Projects tab adapts to dark mode with clear contrast so nothing renders as a glaring white pill or faint
  text.
- **Clear per-repository Undo and aggregated features.**
  - Each repository grouped under a parent project card appears as its own clearly paired chip with its own
    inline Undo button, so you always know which repository you are ungrouping.
  - Features from every repository grouped under a parent project appear inside that parent project's card
    (showing which repository each feature came from when grouped).
- **Reversible Hide and Restore for projects.**
  - Each visible project card offers a **Hide** button that removes the card from the main Projects grid
    without deleting any historical data.
  - Hidden projects live in a collapsed **Hidden projects** section at the bottom of the Projects tab, where
    each can be restored with one click.
  - Hiding and restoring a project persists across restarts and updates live across every open office
    window.
- **Friendly display names for departed extra teammates.** Feature step chips and related labels show the
  teammate's friendly name (for example, "Nova") instead of a raw internal identifier.

## Out of scope

- Deleting historical activity events or project records from the office database.
- Changing how agents report project names.
- Redesigning other tabs (Board, Threads, Details, Control tower) beyond shared chip styles and friendly
  name formatting.
- Adding multi-level project nesting (grouping stays one level deep, no chains).

## Assumptions

- Hiding a project hides its card on the Projects tab only; it does not stop agents from working or
  reporting in that project, and restoring it brings all of its history and features right back.
- Existing project renames and "Show under" groupings continue to work without any migration.
- Light-mode colors remain soft and readable, keeping the cozy office look.

## Sign-off points

1. **This proposal** (owner approves scope before any code is written).
2. **UX review / design-shots** (light and dark mode screenshots of the Projects tab checked before merge).

## Capabilities

### Modified Capabilities

- `office-view`: fixes dark-mode readability of feature step chips and status pills, pairs each grouped
  repository with its own Undo button, aggregates features from grouped repositories into the parent card,
  adds reversible Hide/Restore for projects synced live across windows, and displays friendly names for
  departed extra teammates.

## Impact

- Server project settings: stores a reversible hidden-projects list alongside existing project names and
  groupings, and broadcasts changes live to all connected office windows.
- Web Projects tab & styles: theme-aware colors for step chips and status pills, per-repo Undo pills,
  aggregated grouped features, Hide button and collapsed Hidden projects section.
- Web name helper: turns departed extra-teammate identifiers into friendly capitalized names everywhere
  they appear.
