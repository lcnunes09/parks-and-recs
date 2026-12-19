# Design: finding the role in a wrapped first message

## What was found (2026-12-19)

- The reporter (`packages/hooks/src/first-lines.ts`) looks at the first two non-empty lines of the prompt and stops at
  the first line that is not `Role:` or `Feature:`.
- In a project thread the first prompt the session receives is one long message (about 23,000 characters in a real
  transcript). It starts with attachments and the harness's project-context block, which includes a line
  `Thread title: "<title>"`. The coordinator's instructions come near the end, inside a note, indented by six
  spaces, so `Role: Builder` sits roughly 20,000 characters in. The two-line check never gets there.
- A thread started on the owner's own message has her words as the first prompt, so the lines are not first either.
- `session_title` (stored as `sessionName`) is only present when the session has a custom name; for these threads it
  is absent, so `roleOfTitle(sessionName)` has nothing to read. The title is however written in the context block.

## Approach

1. Search the whole first message (cap: first 64,000 characters) for a *pair* of adjacent non-empty lines that are
   `Role:` and `Feature:` in either order, ignoring leading spaces, `>` quote marks and list dashes. A single stray
   `Role:` line is ignored, which keeps pasted text and code from matching by accident. The first pair that yields a
   valid role (closed list) wins; the feature must pass the topic-name check or `none`.
2. Read the `Thread title: "..."` line of the context block as a second source; only the role tag at its start
   (closed list) is used, through the existing `roleOfTitle`. HTML-escaped quotes in it are tolerated.
3. The reporter sends the role it found as the existing `role` fact; the core engine already keeps the first role
   and prefers the labelled line to the session name. No schema change.
4. Only matched values leave the computer; the privacy tests are extended with a long wrapped message.

## Alternatives considered

- Asking the platform to pass the title as `session_title`: outside this project's control.
- Reading only the last message lines: fragile, the starter's note is not always last.
- Guessing the role from the branch or title words: rejected earlier by the owner's own rule.
