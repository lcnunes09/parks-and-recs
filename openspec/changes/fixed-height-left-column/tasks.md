# Tasks

Spec first: nothing below starts before the owner approves this pull request and the drawing. This change shows
in the left column, so the **UX designer's design check** runs before it is built and screenshots are checked
after, against section 11 of the Team Area Threads drawing.

## 1. Sizes (pure)

- [ ] 1.1 Failing tests: the four heights always add up to the window height and never go under their minimums
- [ ] 1.2 Failing tests: the Threads cap is 45%, or the waiting rows' height when that is more
- [ ] 1.3 Failing tests: below the sum of the minimums, the function says the column scrolls

## 2. Turn-taking

- [ ] 2.1 Failing tests: exactly one of Free and Chat is open; tapping the folded row swaps them; the default is Chat open
- [ ] 2.2 Failing tests: a new waiting thread and a new chat line change nothing; reopening the office resets it
- [ ] 2.3 Failing tests: the folded Chat count rises with arrivals and clears on opening

## 3. The page

- [ ] 3.1 Folded Free row: count, up to five portraits, "+N", name on hover, 44px
- [ ] 3.2 Open Free list: one row per teammate, scrolls inside, empty-list line
- [ ] 3.3 Folded Chat row: newest line and count; open Chat follows the newest line
- [ ] 3.4 Fixed-height column and the Threads cap measurement
- [ ] 3.5 Focus, `aria-expanded`, reduced motion
- [ ] 3.6 Phone layout and both looks

## 4. Check

- [ ] 4.1 Browser tests at three window sizes, light and dark
- [ ] 4.2 Design check against section 11 of the drawing (screenshots in the pull request)
- [ ] 4.3 The owner checks it in her own office
- [ ] 4.4 Release keeper archives the change
