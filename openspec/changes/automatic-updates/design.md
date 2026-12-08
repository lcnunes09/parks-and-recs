# Design: Updates that happen by themselves

## Context

What exists on `main` today (checked 2026-12-08):

- `parks-update` pulls, installs and runs `office:update`, which updates the release, then (`one-step-update`) puts the relay online when its tree hash changed and Cloudflare is signed in, publishes the cloud reporter when its checksum changed, and restarts. It keeps `cloud-sync.json` in the office folder.
- The cloud setup line (`cloudSetupLine`) is `curl <relay>/reporter/<sha256> | sha256sum -c | node install`. The sha256 is in the line, so the line changes whenever the reporter changes. This is the manual paste.
- The relay (`reporterRoute`) takes `PUT /reporter/<sha>` with the computer key and re-checks the checksum, and serves `GET /reporter/<sha>` with no key (the cloud setup runs before the network secret is added, so a key could never arrive). `SqlShelf` keeps the newest 3 bundles.
- Cloud environments cache their setup. Earlier a new thread reused a cached build and showed no change (see the "cloud setup line" notes). So a "fetch current" line alone cannot be assumed to refresh on every thread. This is why the reporter also refreshes itself at session start (decision 4).
- The office version is the release folder name; releases are published by the owner and built by `release.yml`.
- Reporters send allow-listed events only. The relay stamps each note with its origin.

## Decisions

### 1. How the setup line becomes stable (needs the owner's choice)

Three options, one recommendation.

| | Line | What an attacker with the relay account can do | Paste on a new reporter |
| --- | --- | --- | --- |
| A. Pinned checksum (today) | fingerprint inside | Nothing: the line only accepts the exact file | Every time |
| B. Fetch "current" with no check | address only | Run any code in every cloud thread, which has repo access | Never |
| **C. Signed note (recommended)** | address + public key | Nothing useful: cannot sign; can at worst serve an older genuine reporter | Never |

**Why C.** B turns Cloudflare access into code execution in every cloud thread. The relay is on a free account and its read endpoint is deliberately keyless, so its trust is low. C moves trust to a key that never leaves the owner's computer, as in how release checksums are published but with a signature so the note itself cannot be swapped.

**How C works.**
- Ed25519 via `node:crypto` (no dependency). The private key is created on first publish in the office folder with mode 0600; never sent anywhere, never printed.
- Publishing builds the bundle as today, then creates a manifest `{ "v": 1, "n": <increasing number>, "sha256": "<bundle checksum>" }`, signs its exact bytes and `PUT`s the bundle and then `PUT /reporter/current` (computer key) with the manifest and base64 signature.
- Relay: stores the manifest like a bundle (a `current` row; no new table is strictly needed, one more row kind in the existing `reporters` table is enough). `GET /reporter/current` answers the manifest and signature with no key. The relay does **not** verify the signature (it has no say in trust), but rejects a manifest whose `sha256` it does not hold or whose `n` is not larger than the current one.
- Setup line: `node -e` with the public key and relay address inline. It fetches `current`, checks the signature with the embedded key, fetches the bundle by the signed `sha256`, checks it, writes it and runs `install`. Any failure installs nothing and exits 0 (never blocks the thread), printing one reason to the setup output. The line uses only `curl` and `node`, which the current line already needs.
- The line is stable as long as the relay address, the public key and the line's method stay the same. A line change (rare) is shown as one named action; both old and new lines keep working until the owner pastes the new one because the relay keeps serving by checksum.
- Replay: the signed number `n` stops the reporter from installing something older than what it has (see 4). A fresh setup has no memory, so a hostile relay could serve an older **genuine** reporter to a brand-new environment. That is the accepted residual risk; adding an expiry was rejected because it would silently stop a long-quiet environment.
- Key loss: a new key means a new line and one paste, announced as one action. Two computers: the key is copied once by the owner (documented step), or the second computer reports "key missing" as its one action. Not automated, because moving a private key by software is a bigger risk than one manual copy.

### 2. What the office can know (signals, none invented)

A `UpdateFacts` object, built from small ports (same style as `sync-cloud.ts`, easy to fake in tests):

| Fact | Source |
| --- | --- |
| `codeBehind` | `git fetch` in the clone, then `rev-list --count HEAD..origin/main`. The clone path is saved by `office:update` into the office folder, because the running office lives in a release folder, not in the clone. |
| `releaseBehind` | existing `latestTag()` (GitHub REST via the owner's `gh`) vs the running version |
| `unreleased` | `git diff --name-only <latest tag>..origin/main` limited to paths that ship in the release package (server, web, hooks, core, updater); relay-only or docs-only changes do not count |
| `relayBehind` | `GET /health` gains `build: <tree hash of apps/relay + packages/core>` stamped at deploy by wrangler's `--var`; compare with the clone's `relayFingerprint` |
| `reporterBehind` | `GET /reporter/current` manifest sha256 vs the freshly built bundle's checksum |
| `cloudReporterSeen` | the new reporter version field on cloud notes (decision 5) |
| `cloudflareSignedIn` | existing `Wrangler.isSignedIn` |
| `cloneState` | existing `checkClean` |
| `autoOn` | the setting (decision 6) |

Not knowable: whether the setup line was pasted. It can only be inferred after the fact when a cloud note carries the new field. Everything unknown renders as "not known yet".

`/health` stamping: wrangler `--var BUILD:<hash>` at deploy adds a plain variable, which is a normal deploy option and not a Cloudflare plan or setting change. `office:sync-cloud` already deploys with an argument list, so this is one more argument.

### 3. Status as data

A pure function `updateStatus(facts) -> { state, headline, will, action?, more, checkedAt }`. States: `up_to_date | updating | will_handle | needs_you | cannot_check`. Action priority (fixed, tested): 1 clean the project folder or sign in to Cloudflare (blocks everything), 2 first-time cloud paste, 3 publish a release, 4 other computer behind (informational, never an action). `more` is the count of remaining actions. Exposed on the existing office state channel as a small read-only record and shown by the UI later. The screen is not drawn here; the UX designer owns it.

### 4. Reporter refresh in already-prepared environments

The installed hook already runs the reporter on session start. On `SessionStart` it first calls `refresh()`: fetch `current` (3 s timeout), verify signature with the public key baked into the installed bundle (the same key as the line), and if `n` is larger than its own, download, check sha256, replace itself atomically, and run the new one for the rest of the session. Never throws, never prints, never delays the session by more than the timeout, never runs unverified code. It reuses the verification module from the line (one function, one test set), so the check exists once.

### 5. One new allow-listed field

Cloud notes gain `reporterBuild` (the manifest number `n`, a small integer). It is added to the allow-list in `core`, the relay stamp rules and tests (a note with any other new field is still rejected). It carries no words, paths or code.

### 6. The automatic mode

- A setting `autoUpdate` (off by default) in `office.env`-style settings; toggle through the office (UI later) or `npm run office:auto-update on|off`.
- The check runs in the office server on start and every 6 hours with jitter, plus a small `refreshUpdateStatus` call when the page opens. Cost: one GitHub REST call, one `git fetch`, two relay GETs. Well inside every limit; they respect the relay usage budget already specified.
- When on, the apply path reuses `updateEverything` (release update, relay, reporter, restart) but through the same ports and guards, in a child process so a crash cannot take the office down. The order, clean-main guard, signed-in check and "never print output" rules from `one-step-update` stay.
- `git pull` is `--ff-only`. If it cannot fast-forward, nothing is applied and the one action says so.
- Restart gate: runs when no agent activity for 5 minutes and no pending approval, or immediately on request, or after 4 hours waiting if only reports (never while an approval is open). One restart per update (a flag in `cloud-sync.json`).
- Retry: 3 tries with 1, 5 and 30 minute waits, then stop and show the action. State stored in the office folder; no secrets.

### 7. History

A small append-only file in the office folder with `{ at, what, computer, result, reason? }` for 30 days, pruned on write. Reasons are fixed phrases (never raw tool output).

## Security

- Signing key: private, 0600, created locally, never transmitted or logged; tests assert no key bytes appear in output, history or notes.
- Verification fails closed on every path: bad signature, mismatch, missing field, old `n`, oversized file (reuse the 1.5 MB cap).
- Setup line and refresh are the only places that run downloaded code. Both run the same verified function.
- Relay trust is reduced, not increased: it can withhold or serve an older genuine reporter, never new code.
- Automatic apply is bounded by the existing guards: clean main, fast-forward only, signed-in Cloudflare, no raw output printed, argument-list child processes, no shell.
- Notes and history carry no prompts, code or paths. The new field is a small number.
- Fails closed: any doubt means the step is skipped and surfaced as the one action.

## Risks

- **Cached cloud environments** may keep the line's earlier result. Mitigated by the session-start refresh; confirm with a real cloud thread after the first release (cannot be tested from this session).
- **Wrangler `--var` stamping** depends on wrangler's behaviour: tested with a faked child process; to confirm on one real deploy.
- **A lost or copied signing key** costs one extra paste. Accepted.
- **Auto-restart during a long job** hides the live view for a few seconds. Gated on quiet time.
- **GitHub or relay limits**: the status falls back to "cannot check" rather than guessing.

## SOLID notes

Each fact comes from one port, each step is one function, the status is a pure function of facts (single responsibility, easy to test); new steps are added without touching others (open/closed); the verifier is one module used by line, refresh and tests (no duplication).
