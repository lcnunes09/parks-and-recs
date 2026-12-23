# Tasks

Spec first: nothing below starts before the owner approves this pull request and the section 32 drawing. This
change shows on screen, so the **UX designer's design check** runs after the build, against section 32.

## 1. Confirm the starting point

- [ ] 1.1 Open the running office and confirm whether the extra card, the Details pop-up and the Hire card already
      share the teammate card's frame; list what differs (the design check did not open them)
- [ ] 1.2 Check the Release card, the Needs you list and the Archive for cut-off tops; change them only if cut off

## 2. The shared frame

- [ ] 2.1 Failing browser tests: at a short window height the header (name, close) stays visible after scrolling
- [ ] 2.2 One frame component with pinned header, scrolling body and optional footer, on top of the PR 478 rule
- [ ] 2.3 Slim always-visible scroller, bottom fade while more is below, header line once scrolled
- [ ] 2.4 Opening another teammate returns the body to the top
- [ ] 2.5 Extra header: name and "Extra · role"
- [ ] 2.6 Move the Details pop-up and the Hire card onto the frame; Hire button in the footer

## 3. Phone, keyboard, chip

- [ ] 3.1 Failing tests, then bottom sheet at most 85% with grabber, swipe down and close button
- [ ] 3.2 Escape, keyboard scrolling, close button name
- [ ] 3.3 Failing contrast test, then Project chip colours (7:1 in both looks) and wrapping of long names

## 4. Check

- [ ] 4.1 Design-check screenshots at a short height, desktop and phone, light and dark, name and close visible
      while scrolled
- [ ] 4.2 The owner checks it in her own office
- [ ] 4.3 Release keeper archives the change
