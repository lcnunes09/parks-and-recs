# Tasks

## 1. The question path

- [ ] 1.1 Re-check the PermissionRequest input and output fields in the hooks reference, and record them here
- [ ] 1.2 Test then add `QuestionDesk` (open, answer, expire, close on a later note) (verify: "A stale or forged answer", "Answered in Claude Code first")
- [ ] 1.3 Test then add `POST /questions`, the long poll and the live window `answer` message (verify: "After the answer")

## 2. The hook

- [ ] 2.1 Test then add `answer-hook` with the preview, the secret check and fail-closed exits (verify: "Office closed", "No answer in time")
- [ ] 2.2 Register it for `PermissionRequest` only when `OFFICE_ANSWERS=on` (verify: "Switched off")

## 3. The page

- [ ] 3.1 Test then add the preview and Approve / Deny to Needs you (verify: "Approve a command", "Deny a change")
- [ ] 3.2 Browser test and design check screenshots

## 4. Docs and owner check

- [ ] 4.1 Explain the setting and the accepted risk in the install guide
- [ ] 4.2 Owner check: approve one real command from the office
