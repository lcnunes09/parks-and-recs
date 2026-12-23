# Tasks

## 1. Core and reader (test first)

- [x] 1.1 Failing tests, then code: `pullRequestUnread` gives the right reason for refused repo, unreadable checks
      (not when conflicts), failed read, not read yet; none for a pull request with a status, a draft, merged, closed
- [x] 1.2 Failing tests, then code: the reader sets the reason in each of the four cases; reasons are fixed words only
- [x] 1.3 Failing tests, then code: `get` reads health for an open pull request, shares the per-pass cap, and a spent
      cap gives `not-yet`
- [x] 1.4 Failing tests, then code: `unreadCount` for the Ready to merge list; unread pull requests are never counted ready

## 2. Screens

- [x] 2.1 UX designer: draw the not-read line (row, Board, phone, light and dark), the "N not read" in the Ready to
      merge list, and the new-version note. Done and approved: section 27 of Team Area Threads
      (`designs/pr-unread/index.html`). Screens must match it
- [x] 2.2 Failing tests, then screens: the line is plain muted text with a dotted icon in the chip's slot and height;
      the four fixed sentences; a button named "Checks not read: <reason>" that opens on hover, focus and tap and closes
      on a tap elsewhere or Escape without moving a row; never on a draft, merged or closed pull request; a conflicts
      chip wins; one note per open line and none on a folded tail; the same line on Board under "Doing now"; no
      effect on Needs you, lantern, siren or sound
- [x] 2.3 Failing tests, then code: `isPageStale` and the floating new-version note (top centre, full width on a
      phone, polite status, no focus, outlined Reload pill like Dismiss, no Dismiss); hidden for "dev" and when versions
      match; the unsent-chat line only while the Chat box has text; nothing reloads by itself
- [x] 2.4 Failing tests, then code: the Ready to merge list ends with "N not read" (dotted icon, plain text) only when
      N is above zero and at least one is ready; the pill number counts only read pull requests
- [x] 2.5 Design check as the UX designer: screenshots (light, dark, desktop, phone) of the row, Board card, Ready to
      merge list and new-version note match section 27, including the 18 px line height and the 44 px phone tap area

## 3. Docs and check

- [x] 3.1 Update `docs/github-read-token.md` to say what the line means and how to fix each reason
- [ ] 3.2 `npm test`, `npm run typecheck`, `npm run spec:validate`, `npm run lint`

## 4. Follow-ups

- [ ] 4.1 The Chat has no text box today, so the unsent-chat line cannot show yet. The future Chat box must call
      `setChatHasText` in the office store (true while it holds text). Other boxes (release card, office code,
      projects) also lose typed text on a reload; consider them for the same flag.

