# Design: Answer from the office

## Context

- `PermissionRequest` fires when Claude Code would show its permission prompt; the reporter maps it to
  `approval_requested` today and exits at once.
- Hooks reference (https://code.claude.com/docs/en/hooks, read 2026-12-05): a `PermissionRequest` hook may answer
  with `{"hookSpecificOutput": {"hookEventName": "PermissionRequest", "decision": {"behavior": "allow" | "deny"}}}`.
  Exiting 0 with no output means no decision, so Claude Code shows its own prompt. A hook that times out is
  cancelled and its output discarded. Command hooks default to a 600 s timeout, set with `timeout`. Task 1.1
  re-checks the input fields, the deny `message` field and whether the prompt shows while the hook waits.

## Decisions

### 1. A separate, waiting hook

A new entry point, `answer-hook`, is registered for `PermissionRequest` only when `OFFICE_ANSWERS=on`, with
`timeout: 610`. It:

1. Sends `POST /questions` (office key) with the agent, session, tool and a **preview** of the input: the
   `command` for Bash, the `file_path` for Edit/Write, else the tool name. The preview is cut to 300 characters
   and goes through the secret detector (a match is shown as "hidden: looks like a secret").
2. Holds `GET /questions/:id/answer` open (long poll, 25 s at a time) for up to 600 s.
3. Prints the `allow`/`deny` decision on an answer; on anything else (no answer, office down, error, bad reply)
   prints **nothing** and exits 0, so Claude Code asks as today (fail closed).

The existing reporter still sends `approval_requested`, so Needs you works even when answering is off.

### 2. Questions live in memory only

`QuestionDesk` in the server keeps open questions in a `Map` (id = 128-bit random), each with a 600 s expiry.
Previews are never passed to the event log, `writeLog` or the relay forwarder. A question closes on an answer,
on expiry, or when a later note shows the session moved on (answered in Claude Code).

### 3. Only the page answers

The page sends `{ type: "answer", id, behavior }` over the live window, which is already authenticated with the
office key. `POST /questions` is refused unless the request's host is `127.0.0.1`/`localhost` (as today), and
there is **no HTTP route to answer**, so a process that holds the key cannot answer with `curl`; it would have
to run a live window. That is the same trust as the terminal itself; the PR names it as an accepted risk.

### 4. Needs you

`NeedsYouTray` shows the preview in a monospace line and Approve / Deny buttons when the question is open and
the setting is on; Deny asks once ("Deny Leo running this command?") to avoid slips.

## Risks / Trade-offs

- **A process running as you can open a live window and answer.** Same reach as typing in your terminal.
  Mitigation: off by default, per computer, and every answer is noted (without the preview) in the history.
- **Command text on screen.** Needed to answer safely; held only in memory while open.
