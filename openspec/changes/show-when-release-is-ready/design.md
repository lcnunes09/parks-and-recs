# Design

This is the only technical part. Product language lives in the proposal and the spec.

## Reading the release

GitHub's release record lists its attached files and when it was published:
`GET /repos/{repo}/releases/tags/{tag}` returns `published_at` and `assets[]` (name, state). A release counts as
ready only when **both** `parks-and-recs-{tag}.tgz` and `parks-and-recs-{tag}.tgz.sha256` are present and their
`state` is `uploaded` (a half-sent file shows `starter`, which must read as "building").

One pure function, shared by both readers, decides the status:

```
installStatus({ tag, publishedAt, assets, now, installedVersion }) ->
  "installed" | "ready" | "building" | "missing"
```

- `installed`: `installedVersion === tag`.
- `ready`: both files uploaded.
- `building`: not ready and `now - publishedAt < 20 min`.
- `missing`: not ready and 20 minutes or more.

It lives in the updater package (`install-status.ts`, no I/O, no clock of its own: `now` is passed in) so that
the server imports it and `parks-update` uses the very same rule. One rule, two callers: the words in the office
and in the terminal can never disagree.

## The office side

- **Allow-list.** The release door only lets Rosa's GitHub App call a short list of paths
  (`github-api.ts`). Add one read path, `/releases/tags/{tag}` (GET only, tag matched by the existing strict
  version pattern). No write verb is added, so Rosa's two actions ("look", "publish") are unchanged. The
  installation token already has Contents access, which covers reading a release's files; no new GitHub permission
  is needed.
- **A small watcher** (`release-install-watch.ts`, next to `start-release-asks.ts`) owns the schedule: for each
  project's latest published release younger than 30 minutes and not yet final, call the reader every 30 s for the
  first 10 minutes, then every 2 minutes. It takes `now` and the repeat helper as inputs, so tests run with a fake
  clock. It starts again after a restart by listing recent releases (`history` already knows each publish time).
  Cost: at most about 25 small reads per release, then none.
- **Where the answer lives.** `ReleaseEntry` (state `done`) and each project's last-release row in
  `ReleasesView` gain one optional field, `install: { status, checkedAt, lastLookAt, watching, stoppedAt?, busy,
  buildUrl?, error? }`. `watching` says whether the office is still looking or stopped (so the last line can say
  which), `stoppedAt` is the time it stopped, and `busy` is true while a Check again read runs (the button
  disables and the screens show the working look). `error` is a code from a closed list of plain reasons, never
  GitHub's own text. Both screens read the same
  field, which is how "the same words everywhere" is guaranteed. `buildUrl` is the release page's workflow link,
  built from the repo and tag, never taken from GitHub text.
- **Installed.** The office already knows the version it runs (show-version). `installedVersion` comes from there.
- **Offline.** A failed read keeps the previous `install` and only leaves `checkedAt` as it was. The screens show
  "As of {time}" for any status the office is still looking at (building, or "did not appear" before minute 30)
  when `checkedAt` is older than two minutes. A final status (ready, installed) never fails a read. A refusal (401/403) sets
  `install.error` to a plain reason and stops the schedule.
- **Check again.** A new window message, `release: check-install` with the entry id (same strict parser as the
  other presses; no HTTP route). It performs one read and sets `busy` until it ends. A second press while `busy` is
  ignored. It is offered from minute 20 and when the read was refused.
- **Installed name.** The computer's own name comes from the setting the office already keeps for this computer; if
  none is set, the screens fall back to "this computer".
- **Screens.** The card section and the table cell render the same component, so the words, icons, button and
  accessibility (a polite live region, no focus move) cannot drift. The Releases table becomes one card per project
  on a phone. The done-card picture in `docs/design/rosa-release` is updated.
- **Quiet.** The field is not an ask: `needsYou`, the lantern, tab count and sounds are computed from
  `kind: "ask"` entries only, and `install` never creates one. A test pins this.

## `parks-update` side

`GitHubReleases.download` already lists the release's files, and today throws "Ask the owner to re-run the Release
workflow" when either is missing. Change it to call `installStatus` with the release's `published_at` (the same
REST call already returns it; no extra call) and throw a typed `InstallFileNotReady` carrying `building | missing`
and the tag. The command's closing line maps those to the two sentences in the spec. Everything else (rate limit,
checksum, offline) is untouched. It uses the owner's own `gh` login, as today.

## Trade-offs

- **Time limit instead of reading the build result.** Reading the build's own run would say *why* it failed, but it
  needs an extra GitHub App permission (Actions: read). A time limit needs nothing new and is right whenever the
  build is stopped at 15 minutes. Chosen for now; recorded as sign-off 1.
- **Polling instead of a GitHub push (webhook).** A webhook needs a public address on the owner's computer, which the
  project avoids. Polling for 30 minutes after a publish is cheap and stays inside the local-first rule.
- **One shared rule** rather than a copy in the office and in the updater: avoids drift (DRY), and the rule is a pure
  function so it is easy to test first.

## SOLID and structure

- Single responsibility: the rule (`installStatus`), the reader (door), the schedule (watcher) and the screens each do
  one thing.
- Dependency inversion: the watcher depends on a small `ReleaseReader` interface and a clock, so tests use fakes.
- Open/closed: the new field is optional; existing cards and tables without it render as today.

## Security

- Read only; the new path is added to a strict allow-list and takes only a checked version tag.
- The build link is composed from the checked repo and tag; nothing from GitHub's text is shown as a link or run.
- File names from GitHub are compared, never used in a path in the office. In `parks-update`, the download still goes
  through the existing tag check, checksum check and temporary folder.
- Nothing sensitive is logged or sent; no new secret, port or permission.
- Fails safe: unknown or unreadable means "not ready", never "ready".
