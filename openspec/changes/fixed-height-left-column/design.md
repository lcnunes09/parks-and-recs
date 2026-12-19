# Design: a fixed-height left column

## Context: how the column is built today

Read from the code, not run. Update this list from the code before the first task starts: the spec lists only what
the owner sees.

- The left column is a flex column inside `apps/web/src/App.tsx` and `styles.css`. The Threads panel, the Free list
  and Chat are children. The Threads panel and the Free list are sized by their content, and Chat takes what is
  left, with a minimum set for the "waiting threads" rule.
- The panel's component (`panels/`) renders the Free list at its bottom, always open.

## Decisions

1. **One flex column with a definite height.** The column gets `height: 100dvh` minus the top bar. Every child
   either has a fixed size (the folded rows, 44px) or `flex` with an explicit minimum. The column has
   `overflow: hidden` and only the children scroll. Below the sum of the minimums the column gets `overflow-y:
   auto`, which is the last-resort scroll the spec allows.
2. **Sizes as three numbers, one place.** Threads minimum 110px, Chat open minimum 170px, Free open minimum 100px,
   folded rows 44px, Threads cap 45%. They live in one small constants file used by the CSS variables and by tests,
   so the spec's numbers and the page cannot drift apart.
3. **The Threads cap is the one thing CSS cannot say.** "At most 45% unless the waiting rows need more" needs the
   waiting rows' height, so a layout effect measures the bottom of the last waiting row, sets `max-height` on the
   panel to the larger of that and 45% of the column, and re-runs when rows, the window or the font size change
   (`ResizeObserver`). The drawing does the same.
4. **One state value.** `open: 'free' | 'chat'` in the left column's component, default `'chat'`, not persisted.
   Folded and open views are two renderings of one component each, so the Free list and Chat keep their own code
   and tests. Single responsibility: the column decides who is open, Free and Chat only draw.
5. **Folded Chat's count.** The count of lines since folding is the same value the phone's folded Chat header
   already needs. It is computed once from the chat log and used by both. Opening Chat resets it.
6. **Accessibility.** The folded rows are buttons with `aria-expanded` and a label that names the count and the
   free teammates. After a tap, focus moves to the header of the part that opened, which is a button that folds it
   again. Height changes animate for about 100ms and not at all under `prefers-reduced-motion`.
7. **Faces on the Free row.** Up to five, then "+N", so the row fits the narrowest column (330px) even when the
   office has many more teammates. Names come from the portrait's title and the row's label.

## Trade-offs

- A cap of 45% leaves Chat a real share but makes a long list of working threads scroll sooner. The spec lets
  waiting rows exceed the cap, because those are the ones that must not be hidden.
- Not remembering the choice costs one tap per visit. Remembering it would hide the default the owner asked for
  behind an old choice. Left open for the owner (sign-off point 2).
- Measuring in JS is a small amount of code, but a pure CSS rule would not know the waiting rows' height.

## Security and privacy

No new data, no network, no storage. Names and counts shown are already in the page.

## Testing

- Unit tests for the size function (inputs: window height, waiting-row height, which part is open; outputs: heights
  of the four parts) so the numbers are tested without a browser.
- Browser tests at 1440x900, 1024x600 and 390x844, light and dark: heights sum to the window, only one of Free and
  Chat is open, focus moves, the count clears, the waiting rows stay visible.
- The CI design check compares screenshots with section 11 of the drawing.
