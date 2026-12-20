# Proposal: Finish the clean-up of the Threads panel

## Why

A check of the clean-up rules found rows that stay forever, rows that archive too late, a pull request badge that
shows an old merged pull request, and a name that looks like a code. Each one makes the panel look like it is
holding work that is over.

## What changes

- **Rows waiting in line go away when quiet.** A thread waiting for a seat, or a row waiting for the next
  teammate with no pull request, moves to the Archive after 4 quiet hours (the same time as an answer nobody
  opened) and comes back as soon as its thread speaks again. A row that has a pull request still waits for that
  pull request to end.
- **The unused "Thread ended" reason is removed.** Nothing ever set it: a finished thread simply leaves the panel.
  The Archive filter no longer offers it.
- **Other projects' pull requests are read automatically.** The office also reads the repositories named by its
  own notes, read-only and a small number at a time, listed in the Control tower as "from notes", next to the saved
  list. A pull request is always looked up by its repository and number together, never by number alone.
- **A closing note after a merge is not new work.** A note within 15 minutes of a pull request ending leaves the
  row archived. Later news still brings it home.
- **A row shows the right pull request.** When a thread has several pull requests, its row shows the newest open
  one; a merged one shows only when all of them are merged.
- **Untitled threads read well.** "Untitled thread in next-game · 0p5qwz" replaces the made-up branch code.

## Out of scope

Freeing a seat when a turn ends (its own change), and local threads waiting on a permission prompt.
