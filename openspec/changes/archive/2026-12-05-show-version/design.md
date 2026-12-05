# Design: Show which release you are looking at

## Where the release comes from

The updater unpacks each release into `<office home>/versions/<tag>/` and points `current` at it (see
`packages/updater/src/version-store.ts`). The server already finds its own files relative to
`import.meta.url`, so `office.ts` takes the folder three levels up from `apps/server/src/` (`OFFICE_ROOT`) and
`officeVersion(root)` returns its name when it is a release tag (`v1.2.3`), otherwise `"dev"`.

Why the folder name and not a `VERSION` file written by the release workflow: the folder name is already the
updater's single source of truth, so there is nothing new to keep in step, and releases built before this
change (v0.7.0) still show their version.

## How it reaches the window

- `handleLiveWindow` adds `version` to the first `snapshot` message. `buildOfficeApp` takes an optional
  `version` (default `"dev"`), so existing tests and callers need no change.
- `parseMessage` keeps `version` only when it matches `v<1-4 digits>.<…>.<…>` or `dev`, so the title can never
  show anything else, even from a misbehaving office.
- The store keeps `version` (`undefined` until the first snapshot); `App` passes it to `SummaryLine`.
- `SummaryLine` renders `<strong>Parks & Recs<span class="sep" aria-hidden> | </span><span
  class="version">v0.7.0</span></strong>`, styled like `JobTag`: Inter, 12px, regular weight, muted colour.

## Trade-offs

- Not added to `/health`: nothing reads it there yet. Easy to add later for the updater.
