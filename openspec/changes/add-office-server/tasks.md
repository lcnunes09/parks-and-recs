# Tasks

## 1. Setup

- [x] 1.1 Create the `apps/server` workspace with the dependencies from design.md, pinned; verify `npm test` and `npm run typecheck` pass

## 2. Storage and projection

- [x] 2.1 Write failing tests for the event log (append, duplicate ignored, replay order, survives reopen), then implement `SqliteEventLog`; verify with `npm test`
- [x] 2.2 Write failing tests for the projection (snapshot on start from history, publishes only changed agents, quiet-period tick), then implement it with the in-process bus; verify with `npm test`

## 3. HTTP, auth and live updates

- [ ] 3.1 Write failing tests for auth (missing/wrong token same 401, bad Host refused, body over 4 KB refused), then implement the hooks; verify with `npm test`
- [ ] 3.2 Write failing tests for `POST /events` (202 accept, 202 duplicate, 400 safe errors, nothing stored on reject), then implement; verify with `npm test`
- [ ] 3.3 Write failing tests for `/live` (token as first message, snapshot then changes within 1 s, closes without token) and `/health`, then implement; verify with `npm test`
- [ ] 3.4 Write a test that the server binds 127.0.0.1 only and creates the token file with mode 0600 on first start, then implement `config.ts` and `main.ts`; verify with `npm test`

## 4. Background service

- [ ] 4.1 Write tests that render the launchd plist and systemd unit from templates, then implement `office:install-service` (shows the file, asks y/N) and `office:uninstall-service`; verify with `npm test`
- [ ] 4.2 Update `docs/install.md` and run the updater end to end against a locally published test package; verify update, health and rollback

## 5. Review

- [ ] 5.1 Reviewer checks every scenario has a test and runs `npm run lint`, `npm run typecheck`, `npm test`, `npm run spec:validate`

## Workflow follow-up

- After the code merges, the Release keeper archives this change.
- Next change: the Claude Code reporter that sends activity notes to this server.
