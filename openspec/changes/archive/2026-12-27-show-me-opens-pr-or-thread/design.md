# Design

## Context

Today `ForYouTray` and `NeedsYouTray` render "Show me" (calls `select(agentId)`), and `ForYouTray` also renders
`AnswerPlace`, which shows an "Open the thread" `<a>` built by `answerPlace()` in `packages/core/src/view/answer-place.ts`
from the session's `threadId` (cloud only). The office has no notion of a pull request.

## Decisions

1. **One resolver, `showMeTarget(session)`, in `packages/core/src/view/show-me.ts`** returns
   `{ kind: "pull-request" | "thread" | "office", href?, threadHref?, note? }` (Open/Closed: the trays only render
   it; they hold no rules). Order: pull request, then thread, then `office`. `threadHref` is also set when both are
   known. The `office` kind carries the note "No link yet" and the tray keeps calling `onShow(agentId)`. Both trays
   share it (no duplicated logic). `answerPlace()` stays for the agent card.
2. **A new soft fact `pullRequest`** on the event: the string `owner/repo#number`, matched by
   `^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}#[1-9][0-9]{0,6}$`. A bad value is dropped (like `threadId`), the
   session state keeps the latest, and `pullRequestUrl()` builds `https://github.com/<owner>/<repo>/pull/<n>`
   from the parts, never from a carried address. The relay passes the fact through as it does `threadId`.
3. **Where the reporter learns it.** On `PostToolUse` of the shell tool, when the command is one that creates a
   pull request (`gh pr create`, or `gh api` posting to a `/pulls` path), the reporter looks in that command's
   output for `https://github.com/<owner>/<repo>/pull/<n>` (exact shape, last match wins) and sends only
   `owner/repo#n`. Output is never stored or forwarded. Fail-safe: no match means no fact, and "Show me" falls back
   to the thread. Alternative considered: ask GitHub from the office by branch name. Rejected for now: it needs a
   token on the owner's computer and polling; the cloud-crew GitHub polling proposal can add it later behind the
   same resolver.
4. **Links open in a new tab** with `rel="noopener noreferrer"`. "Show me" becomes a link-styled button when it has an
   address, so keyboard and screen-reader users get a real link; otherwise it stays a button.
5. **Design check.** The For you entries are only noted in the prototype (not redrawn), so the design check for them
   waits on the redraw. The design-shots picture shows the states (PR with a Thread link, thread only, none).
6. **One resolver for every list.** `showMeTarget()` also returns the pull request's badge words (`"PR 246"`) so the
   Threads panel can draw its badge from the same rule; For you entries keep "Show me" (an exception, pending the owner's decision on that list). No screen rebuilds the rule itself.

## Security

- Only a strictly shaped repository and number leave the session; an address is rebuilt on our side.
- Only `https://github.com` and `https://claude.ai` addresses are ever opened.
