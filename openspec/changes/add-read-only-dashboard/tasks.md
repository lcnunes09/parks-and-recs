## 1. Server

- [ ] 1.1 `dashboardView()` copies only allow-listed fields; budget only `today` and only when on, test first
- [ ] 1.2 `keyCheck(expected)` shared by the office key and the dashboard key; unset dashboard key refuses, test first
- [ ] 1.3 `/dashboard` negative tests: no key, wrong key, office key, wrong host, no CORS permission, `no-store`
- [ ] 1.4 Dashboard key refused on `/events`, `/questions`, `/questions/:id/answer`, `/model-approvals`, `/live`, test first
- [ ] 1.5 `dashboardTokenPath` in `loadConfig`, wired in `office.ts`; new key after deleting the file, office key unchanged, test first

## 2. Docs

- [ ] 2.1 `docs/install.md`: what `dashboard.env` is and how to get a new dashboard key

## 3. Check

- [ ] 3.1 (You) Your widget shows the team from the dashboard, using the key in `dashboard.env`
