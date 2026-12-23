# Design: reading the app's title for a cloud thread

## What was found (2026-12-23)

Checked in the repository and in one real cloud thread (this change's own); no change made then.

- Title sources today (`packages/hooks`): `session_title` on the note (`to-event.ts`), the `Thread title:` line of the
  first message (`first-lines.ts`, `threadTitleOf`), then a name in the session log (`session-log-role.ts`, entries
  `custom-title` / `ai-title`). A real cloud log holds only attachment, queue-operation, user, assistant,
  api-request-route, last-prompt, atis-latch, call-started and tools-used entries, so the third source never fires.
- Hook notes for these threads carry no title key.
- **Reachable:** the app records a title for every cloud thread. The thread's own agent can read it through the app's
  session-lookup tool (it returns title, status and model for a session id). That is an agent tool, which the reporter
  process cannot call.
- **Available to the reporter in a cloud thread (names only; values not read):** the session id
  (`CLAUDE_CODE_SESSION_ID` and `CLAUDE_CODE_REMOTE_SESSION_ID`) and a session token file
  (`CLAUDE_SESSION_INGRESS_TOKEN_FILE`), plus the environment's proxy and its allow-list.
- **Not verified:** whether any address the proxy lets through accepts that token to read the thread's title, what
  scope that token has (it may only write the thread's own events), and whether the answer carries the title. These
  are the open facts; everything below depends on them.

## Approach

### 0. First step: a read-only check (task 1.1)

In a real cloud thread, the check lists which environment names exist, then sends one GET request for this thread
only, to each address the platform documents for reading a session, with the thread's own token, and records only:
the address's host, the HTTP status, and whether the answer holds a title field. It prints no token and no body. The
result goes into this file under "Result of the check". Rules for the check: never print a credential; stop at the
first refusal of the proxy (do not retry policy denials); no write requests.

### 1. If the check passes: reporter reads the title (option a)

- A function `appTitleOf(sessionId, fetch)` in `packages/hooks` makes one GET, 2-second limit, and returns a
  `plainTitle` (one line, at most 80 characters, no control characters) or nothing. The body is read into memory,
  only the title field is picked, the rest is dropped. Nothing but the title is logged or sent.
- Source order becomes: title on the note; `Thread title:` line; the app's title; the log's name (kept for local
  sessions). Later sources never replace earlier ones, except a rename: the app's title replaces an earlier app title.
- When asked: a cloud thread with no title, on its first note and on each later note up to 3 asks in total; once found,
  again on each Stop (a rename shows then). Never on a local thread. A marker per thread in the reporter's own
  folder (like `title-sent`) holds the count and the last title.
- Failure handling (fail closed): any error, timeout, 401/403/404, or a missing field gives no title and counts as
  an ask. The first failure per thread is written once to the reporter's local log with host and status only; it is
  never sent to the office. Notes are never delayed by more than the 2-second wait, and the note is sent even when the
  ask failed.
- Privacy: the token is read from its file for the request only, never stored or sent to the office. The ask goes only
  to the host the check found and the allow-list names; any other host is refused in code.

### 2. If the check fails (option c), and option b

- Behaviour stays as today: the row says "Needs fixing: no title". The guide's text names the gap and the title line.
- Option (b), the relay or office asking with a stored key, is not designed here. It needs a new secret in `.env`
  (never committed), and the key would have to read any thread, so it needs the owner's explicit approval and its own
  proposal.

### 3. Interim title line (core, rules)

- Rule 1 of `STANDING_RULES` (rewritten by `report-project-name-for-every-thread`) gains the clause: "also put the
  line `Thread title: \"<the title>\"` beside them". No new line is added, so the count stays at 18.
- The reader needs no change: `threadTitleOf` already finds that line in the first 64,000 characters. A test pins that
  a bare `Thread title:` line with no wrapper is read, because until now only the wrapper's form was exercised.
- `GUIDE_VERSION` goes up by one on top of the project-name change; if that change has not merged, the two share one
  bump. The version test fails until the entry is written. Entry: "The starting-a-thread rule asks for a
  `Thread title:` line. Project does: replace the block once the owner agrees."
- The guide's Starting a thread section says: a thread started from the owner's message has no place for the lines,
  so its title must begin with its role; the office can read that title only when the app can be asked.

### 4. Connections wording

When option (a) works, nothing changes for the owner. When the reporter has failed to ask the app for a project's
threads, the Connections row for that project says once, in one quiet sentence, "Titles could not be read from the
app for this project's threads; start threads with a title line." The office learns this from one yes/no fact in the
note (`titleAsk: failed`), not from any text of the app's answer. (Offered as a sign-off in the build review, not
required for the first build.)

## Decisions

1. Ask per thread with the thread's own credentials; never a stored owner key.
2. The title is the only thing kept from an answer; same 80-character plain rule as every title.
3. Failing never blocks or slows notes beyond the 2-second wait, and is quiet in the office.
4. The check comes first and its result decides whether the reader is built.

## Risks

- The token may be write-only. Then (a) is impossible and the owner chooses (c) or (b).
- An unofficial address may change without notice. Mitigation: any non-answer falls back to today's behaviour.
- A rename in the app may show up one Stop late. Acceptable.

## Result of the check

Checked 2026-12-23 in a real cloud thread, read-only, one request, no retry.

- Address asked: the thread's own session address on `api.anthropic.com` (the one the environment names for it), with
  the thread's own session token, 5-second limit.
- Answer: HTTP 403 (refused), a JSON error body with no title field.
- Not tried: any other address (the proxy and token were not tested against guessed paths).
- Meaning: the thread's own token does not let the reporter read the thread. Option (a) is not possible with it, so the
  reader (section 1, tasks 3.x) is not built. Behaviour stays as today: "Needs fixing: no title". The interim title line
  (section 3) is built. The owner chooses between (c) accepting the gap with the title line, and (b) a stored key.
