## 1. Report it

- [ ] 1.1 Core: optional `cloudEnv` (checked with `isDeviceName`) and `startedFrom` (closed list) on notes and agent state, test first
- [ ] 1.2 Hooks: the cloud reporter reads `OFFICE_ENVIRONMENT` and maps `CLAUDE_CODE_ENTRYPOINT`; sessions on your computers send neither

## 2. Show it

- [ ] 2.1 Card: "Claude's cloud · <name>" and the "Started from" line, test first
- [ ] 2.2 e2e: a cloud session with a named environment shows it on its card
- [ ] 2.3 docs/cloud-crew.md: add `OFFICE_ENVIRONMENT` to each environment's settings

## 3. Check

- [ ] 3.1 (You) Add `OFFICE_ENVIRONMENT` to your cloud environment, start a thread, and see the name on its card
