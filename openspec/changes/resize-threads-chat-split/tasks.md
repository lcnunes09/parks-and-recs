# Tasks

Spec first: nothing below starts before the owner approves this pull request. This change shows in the left
column, so the **UX designer's design check** runs after the build, against section 21 of the Team Area Threads
drawing.

## 1. Sizes (pure)

- [ ] 1.1 Failing tests: default split is 60 / 40 of the room, and the parts add up to the room
- [ ] 1.2 Failing tests: the split is limited by Threads 110 px and by Chat 170 px or Free 100 px
- [ ] 1.3 Failing tests: too short for both floors hides the handle; the old waiting-row growth is gone
- [ ] 1.4 Failing tests: a share keeps its proportions when the window height changes

## 2. Remembering

- [ ] 2.1 Failing tests: save and restore a percentage on this computer
- [ ] 2.2 Failing tests: missing, unreadable, too small, too large or blocked storage falls back to 60 / 40
- [ ] 2.3 Failing tests: reset clears the saved value

## 3. The handle

- [ ] 3.1 Failing tests: dragging moves both parts equally; Escape restores; touch and pen behave like mouse
- [ ] 3.2 Failing tests: Up/Down 16 px, Shift 64 px, Home, End, Enter; value announced in percent
- [ ] 3.3 Failing tests: double-click and double-tap reset
- [ ] 3.4 Failing tests: free and chat swapping, new rows and new chat lines leave the split alone

## 4. The page

- [ ] 4.1 Handle row on the lower edge of Threads, always visible, light and dark
- [ ] 4.2 Readout while dragging, focused or at a limit; focus ring
- [ ] 4.3 Phone: 44 px handle row, only it takes the touch
- [ ] 4.4 Remove the 45% cap and the waiting-row measurement

## 5. Check

- [ ] 5.1 Browser tests at three window sizes, light and dark
- [ ] 5.2 Design check against section 21 of the drawing (screenshots in the pull request)
- [ ] 5.3 The owner checks it in her own office
- [ ] 5.4 Release keeper archives this change and removes the 45% statement left by `fixed-height-left-column`
