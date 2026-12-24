# Design: one card frame

## Context (read from the repository, 2026-12-23)

- PR 478 added a maximum height and a slim scrollbar to the card in `apps/web/src/styles.css`, covered by
  `apps/web/e2e/card-scroll.spec.ts`. That is the base rule.
- The extra card, the Details pop-up and the Hire card were not opened in the design check, so the Builder must
  confirm in the running office whether each already shares the card's markup and style before reusing it.

## Decisions

1. **One frame, three parts.** A single presentational component (header, scrolling body, optional footer) wraps the
   content of every card. Cards pass content in; they do not style their own height or scroll. This keeps one place
   for the size rule (Single Responsibility, no copies to drift apart).
2. **Height is a CSS rule, not a measurement.** `max-height` is the window height minus the top bar and margin
   (`100dvh` based), the body is the only scroller. No script reads sizes, so there is nothing to test but the
   rendered result.
3. **Fade and header line from scroll state.** A small hook reports "scrolled" and "more below" from the body's
   scroll position; both are visual only and hidden for reduced-motion users' transitions, not their content.
4. **Chip colours are tokens.** The Project chip takes its colours from two named tokens per look, and a unit test
   checks the contrast ratio is at least 7:1 in each (a test already exists for contrast in `contrast.test.ts`).
5. **Security.** Names and statuses are rendered as text, never as markup; nothing new is read or stored.
