# Tasks

## 1. Core and reader (test first)

- [ ] 1.1 Failing tests, then code: `pullRequestUnread` gives the right reason for refused repo, unreadable checks
      (not when conflicts), failed read, not read yet; none for a pull request with a status, a draft, merged, closed
- [ ] 1.2 Failing tests, then code: the reader sets the reason in each of the four cases; reasons are fixed words only
- [ ] 1.3 Failing tests, then code: `get` reads health for an open pull request, shares the per-pass cap, and a spent
      cap gives `not-yet`
- [ ] 1.4 Failing tests, then code: `unreadCount` for the Ready to merge list; unread pull requests are never counted ready

## 2. Screens

- [ ] 2.1 UX designer: draw the not-read line (row, Board, phone, light and dark), the "N not read" in the Ready to
      merge list, and the new-version line, as a new numbered section in the Team Area Threads design. No screen
      code before the owner approves the drawing
- [ ] 2.2 Failing tests, then screens: the line replaces the chip in the same slot and height; reason in hover/tap and
      for screen readers; no effect on Needs you, lantern, siren or sound
- [ ] 2.3 Failing tests, then code: `isPageStale` and the new-version line with Reload; not for "dev"; no automatic reload
- [ ] 2.4 Design check screenshots (light, dark, desktop, phone) match the approved drawing

## 3. Docs and check

- [ ] 3.1 Update `docs/github-read-token.md` to say what the line means and how to fix each reason
- [ ] 3.2 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`
