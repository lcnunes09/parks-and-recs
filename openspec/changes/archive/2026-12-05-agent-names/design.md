# Design: Agents have names

## Context

The roster (`team/roster.yaml`) already gives each agent a `title` (its role, such as "Builder") and a longer
`role` ("Writes the code"). The page shows `title` everywhere. Its comment already says agents will pick their
own name at hiring in phase 2.

## Decisions

### 1. `name` is a new optional roster field

Same rules as `title`: one line, at most 40 characters, no `<` or `>`. Core's `teamFrom` passes it through on
`TeamMember`. Optional, so older rosters keep working, and phase 2 hiring can fill it in later.

### 2. One helper decides what to call an agent

`nameOf(member)` in the page's office model returns `name`, else `title`. Every panel and the 3D tag call it,
so no screen can drift. `roleOf(member)` returns the small-print line: `title`, and on the card also
`role` ("Builder · Writes the code"). Where the name is missing, the small print is left out, so the role is
not said twice.

### 3. Where the role shows (UX)

Matches prototype v5's existing pattern for your own row ("You" with "CEO" in small grey text): the Team list
gets the same `.role` span; the card puts the small print under the heading; the Board puts it under the
name in the first column. The name tag over the head stays name-only so tags do not overlap more than today.

### 4. Starting names

Short, easy to tell apart, with different first letters so the Team list scans quickly: Sam, Iris, Amara, Leo,
Priya, Kenji, Rosa, Otto. Written into `team/roster.yaml`, where the owner can change them.

## Risks / Trade-offs

- **Two words for one agent** (name and role) could confuse at first. The role stays visible in every list
  and on the card, so nobody has to remember who Leo is.
- **Tests that look agents up by title** change to the name. Accessible names (buttons, dialog titles) use the
  name, so screen readers say "Leo".
