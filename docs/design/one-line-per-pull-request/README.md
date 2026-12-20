# One line per pull request: design check

Rendered from the real Threads panel component with sample rows (not the live 3D office), light and dark, at a
340 px column, a 390 px phone and a 280 px column. Compared with section 23 of the Team Area Threads drawing.

Matches: open lines newest first with their own chip, the quiet "N merged" line with a chevron that opens the ended
ones in place (tick for merged, cross for closed), the "+N more open · N merged" tail after two lines, the repository
name only on a row that spans repositories, one Thread link, and a single pull request drawn as it always was.

Deliberate differences:

- The opened "Show fewer" control sits beside the folded line instead of on its own line (it only appears once the
  tail line was opened).
- The status chips draw only the three existing statuses; the "Checks running" chip is built in its own change and
  will fill the same slot.
- "Look at these N pull requests" on the owner's list is covered by tests, not shown in these sample shots.
