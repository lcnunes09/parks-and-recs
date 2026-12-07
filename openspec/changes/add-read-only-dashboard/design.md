# Design: read-only dashboard

## Context

An agent on the owner's PC built a working first version (branch `wip/dashboard-endpoint`): `GET /dashboard`,
a `dashboardToken` in `OfficeAppDeps`, and `dashboard.env` made with `ensureToken`. This change keeps that design
and tightens it after a security review.

## Decisions

- **Route:** `GET /dashboard` (Fastify also answers `HEAD`). Response body:
  `{ type: "snapshot", agents: [{ agentId, state, project? }], team: [{ agentId, name }], questionCount, budget? }`
  where `budget` is `{ today: BudgetReport["today"] }` (numbers only) and appears only when `budget().on`.
  Header `cache-control: no-store`, plus the office's usual `PAGE_HEADERS`.
- **Allow-list, not deny-list.** A pure `dashboardView()` in `apps/server/src/http/dashboard-view.ts` builds the
  body by naming each field it copies, so new fields on `AgentDisplayState` (topic, statusLine, sessionName, tool,
  model, device, cloudEnv, startedFrom, ...) can never leak by accident. Unit-tested with every private field set.
- **One key check, two keys.** `keyCheck(expected)` returns the `onRequest` hook used by `withKey` (office key)
  and `withDashboardKey` (dashboard key). An unset dashboard key refuses everything (fail closed). Checks run in
  `onRequest`, before any body is read, and use the existing `tokenMatches` (SHA-256 then `timingSafeEqual`).
- **Scopes are separate in both directions.** The dashboard key is not accepted on `/events`, `/questions`,
  `/questions/:id/answer`, `/model-approvals` or `/live` (those keep using `deps.token` only). The office key is
  not accepted on `/dashboard`.
- **Where the key lives.** `OfficeConfig.dashboardTokenPath = $OFFICE_HOME/dashboard.env`, set in `loadConfig`
  next to `tokenPath`, so the composition root does not build paths. Made by `ensureToken` (0600, `wx`, refuses
  to start if group/other can read). The file keeps the `OFFICE_TOKEN=` line format so existing files on the
  owner's PC keep working; the file name says which key it is.
- **Rotation.** Delete `dashboard.env`, run `npm run office:restart`. No rotation command (not built).
- **Host, origin, CORS.** The global `onRequest` host allow-list (`127.0.0.1:<port>`, `localhost:<port>`) blocks
  DNS rebinding. No CORS headers are sent, so a cross-site page cannot read the answer and its preflight gets no
  `access-control-allow-origin`. The server still binds to `127.0.0.1` only.

## Risks

- Anything running as the owner can read `dashboard.env`, the same accepted risk as `office.env`; it can only read
  the summary.
- The project id is shown. It is the same allow-listed id the reporter already sends and the window shows.
