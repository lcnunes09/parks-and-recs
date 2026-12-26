# Proposal: A row between steps also leaves when the office is not reading GitHub

## Why

A row between two steps ("Waiting for a Reviewer") whose thread has ended and whose pull request cannot be read
leaves the home list after 4 quiet hours. That rule listed three reasons for "Checks not read". A later change added
a fourth reason, "the office is not reading GitHub on this computer", and it was never added to the rule. With no
usable reading, nothing can ever settle the pull request, so such a row stays at home for ever.

## What changes

- "Not reading GitHub" joins the reasons that let a row between steps leave after 4 hours with no news.
- "Not read yet" still never counts; the next reading settles it.

## Out of scope

- A new end signal, or any change to rows whose pull request is read and open.

## Archive order

This change edits a requirement that the clear-between-step-rows change adds, so archive clear-between-step-rows first.
The delta carries the full requirement with all its scenarios.
