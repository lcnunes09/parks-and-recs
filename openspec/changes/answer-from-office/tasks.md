# Tasks

## 1. The question path

- [x] 1.1 Re-check the PermissionRequest input and output fields in the hooks reference, and record them here
  - Checked 2026-12-05 (code.claude.com/docs/en/hooks). Input: the common fields (`session_id`, `cwd`,
    `permission_mode`, `hook_event_name`, …) plus `tool_name` and `tool_input`. Output:
    `{"hookSpecificOutput": {"hookEventName": "PermissionRequest", "decision": {"behavior": "allow" | "deny"}}}`
    (`updatedInput` exists for allow; we never send it). Exit 0 with no output is a plain success with no decision.
    `timeout` is in seconds; the default for command hooks is 600. Whether Claude Code shows its own prompt while the
    hook waits is not documented: the owner check (4.2) confirms it.
- [x] 1.2 Test then add `QuestionDesk` (open, answer, expire, close on a later note) (verify: "A stale or forged answer", "Answered in Claude Code first")
- [x] 1.3 Test then add `POST /questions`, the long poll and the live window `answer` message (verify: "After the answer")

## 2. The hook

- [x] 2.1 Test then add `answer-hook` with the preview, the secret check and fail-closed exits (verify: "Office closed", "No answer in time")
- [x] 2.2 Register it for `PermissionRequest` only when `OFFICE_ANSWERS=on` (verify: "Switched off")

## 3. The page

- [ ] 3.1 Test then add the preview and Approve / Deny to Needs you (verify: "Approve a command", "Deny a change")
- [ ] 3.2 Browser test and design check screenshots

## 4. Docs and owner check

- [ ] 4.1 Explain the setting and the accepted risk in the install guide
- [ ] 4.2 Owner check: approve one real command from the office
