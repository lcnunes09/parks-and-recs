# Agent events

Every source (Claude Code hooks, scheduled tasks) is converted into this one event shape before anything
else sees it. `parseAgentEvent(raw)` is the only door for untrusted input.

| Field        | Required | Rule                                                                       |
| ------------ | -------- | -------------------------------------------------------------------------- |
| `eventId`    | yes      | 1-128 chars of letters, digits, `.` `-` `_` `:`; used to ignore duplicates |
| `agentId`    | yes      | same rule; matches an id in `team/roster.yaml`                             |
| `sessionId`  | yes      | same rule                                                                  |
| `project`    | yes      | same rule                                                                  |
| `type`       | yes      | one of `EVENT_TYPES` in `event-types.ts`                                   |
| `occurredAt` | yes      | ISO date and time **with** a time zone (`Z` or `-07:00`)                   |
| `source`     | yes      | `claude_code_hook` or `scheduled_task`                                     |
| `tool`       | no       | same rule as ids, e.g. `Bash`                                              |
| `label`      | no       | one line of plain text, at most 80 chars, never secret-looking             |

Any other field (for example `prompt`) is dropped. Prompts, responses, code, file contents, command
arguments, environment variables and credentials are never accepted.

## Example

<!-- example:start -->

```json
{
  "eventId": "evt-0001",
  "agentId": "builder",
  "sessionId": "sess:abc_123",
  "project": "parks-and-recs",
  "type": "tool_started",
  "occurredAt": "2026-12-04T10:00:00-07:00",
  "source": "claude_code_hook",
  "tool": "Bash",
  "label": "Running tests"
}
```

<!-- example:end -->

## Errors

A rejection lists `{ field, reason }` pairs such as `agentId: must be 1-128 characters of letters, digits,
dot, dash, underscore or colon`. Reasons are fixed text and never contain the submitted value, so they are
safe to log or show. Status labels must always be rendered as text, never as HTML.
