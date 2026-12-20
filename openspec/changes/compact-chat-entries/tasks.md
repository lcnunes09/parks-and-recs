# Tasks

Spec first: nothing below starts before the owner approves this pull request. This change shows in the left
column, so the UX designer's design check runs first and screenshots are checked after, against section 19 of
the Team Area Threads prototype. Build after `slim-chat-lines`.

## 1. Entry layout (web)

- [x] 1.1 Failing tests: an entry renders name, cloud icon (cloud teammates only), words, project tag and time in that order
- [x] 1.2 Failing tests: the cloud icon has the text name "In the cloud" for hover and screen readers; no icon for a teammate on this computer
- [x] 1.3 Failing tests: the project tag is one unbroken element; a name wider than the line is cut with an ellipsis and keeps its full name for hover and screen readers
- [x] 1.4 Failing tests: the time shows on every entry, including café talk
- [x] 1.5 Failing tests: café talk has no project tag; a waiting line keeps its orange bar

## 2. Browser check

- [x] 2.1 Browser test with the seven sample lines at 330, 360 and 260 px: a short cloud update is one line at 330 and 360 px, and two at 260 px when it does not fit; the tag never splits
- [x] 2.2 Design check: screenshots of light and dark, column, phone and narrowest column, against section 19

## 3. Docs

- [ ] 3.1 Mention the new layout in the release notes
- [ ] 3.2 Archive the change into `openspec/specs/office-chat` once merged
