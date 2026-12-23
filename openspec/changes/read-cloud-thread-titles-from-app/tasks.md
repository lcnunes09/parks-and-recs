# Tasks

## 1. Check what is reachable (read-only, first)
- [x] 1.1 (result: 403, no reader) In a real cloud thread, run the read-only check from design.md section 0 and write its result under "Result of the check"; if no read is possible, stop and ask the owner to choose (c) or (b)

## 2. Interim title line (core)
- [x] 2.1 Failing tests: the shared rules carry the title-line clause, the line count stays 18, the computer's block, the Connections text and the guide copy stay equal, the version entry exists
- [x] 2.2 Failing test: a bare `Thread title:` line with no wrapper, anywhere in the first message, is read as the title
- [x] 2.3 Make them pass; update the guide's Starting a thread section and `docs/cloud-project-setup.md`, bump `GUIDE_VERSION`

## 3. Reader (only if 1.1 says the app can be asked; not built, 1.1 said no)
- [ ] 3.1 Failing tests: source order; a later source never replaces an earlier one; an app title replaces an earlier app title (rename)
- [ ] 3.2 Failing tests: up to 3 asks per thread until found, once per Stop after; never on a local thread
- [ ] 3.3 Failing tests: error, timeout, 401/403/404, missing field and a non-plain title each give no title and the note still goes out; the first failure is logged locally once, never sent
- [ ] 3.4 Privacy tests: only the title leaves; the token never appears in any note, log line or error; an unlisted host is refused
- [ ] 3.5 Make them pass with an injected fetch (no real network in tests)

## 4. Docs and check
- [x] 4.1 Update `docs/thread-seating.md` (title sources and order)
- [x] 4.2 `npm test`, `npm run typecheck`, `npm run spec:validate`
- [ ] 4.3 After merge: `npm run office:publish-reporter`; owner runs `parks-update` and replaces the rules block per cloud project
