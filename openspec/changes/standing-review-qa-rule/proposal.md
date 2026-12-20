# Proposal

## Why

The office's standing rules tell every session how to handle pull requests, but they say nothing about review and
testing. Today the review and QA steps are only written into one project's own instructions, so a project that has a
build step and is connected to the office does not get them unless the owner remembers to copy them over by hand.
She wants one place to keep the rules, edit them once, and have every project follow them.

Second, an update does not refresh the rules block that is already on a computer. A computer where the block was
added earlier would keep the old text until the owner runs the setup command again by hand, so a new rule would reach
some computers and not others.

## What Changes

- The standing rules gain the review and QA step for any project that has a build step: after a Builder finishes a
  build, a Reviewer checks the pull request and its findings are fixed before the owner hears about it; before each
  release, and after merges the owner will test by hand, a QA tester checks the main branch; a quick fix still gets
  a Reviewer; the coordinator starts these steps without being asked.
- The rules stay in one single list. The block on each computer, the Connections card's copy for cloud projects and
  the cloud guide all show exactly that list, so editing it once changes all three.
- When the owner updates the office, a computer that already has the rules block gets the current text in place.
  Her own lines in the file are untouched, a computer without the block is not given one, and a damaged block is
  left alone with a plain note.
- After a release the owner does two things: run the update on each computer, and paste the updated rules into each
  cloud project's own instructions (the Connections card has a Copy rules button for each).

Nothing else about setup, approval or removal changes.
