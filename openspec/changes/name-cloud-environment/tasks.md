## 1. Report it

- [x] 1.1 Core: optional `cloudEnv` (checked with `isDeviceName`) and `startedFrom` (a short plain code) on notes and agent state, test first
- [x] 1.2 Hooks: the cloud reporter reads `OFFICE_ENVIRONMENT` and copies a plain `CLAUDE_CODE_ENTRYPOINT`; sessions on your computers send neither

## 2. Show it

- [x] 2.1 Card: "Claude's cloud · <name>" and the "Started from" line (known codes in words, others as they are), test first
- [x] 2.2 e2e: a cloud session with a named environment shows it on its card
- [x] 2.3 docs/cloud-crew.md: add `OFFICE_ENVIRONMENT` to each environment's settings

## 3. Check

- [ ] 3.1 (You) Add `OFFICE_ENVIRONMENT` to your cloud environment, start a thread, and see the name on its card
