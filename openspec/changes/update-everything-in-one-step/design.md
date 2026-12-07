# Design: Update everything in one step

## Context

Today the owner runs four things by hand after a release:

1. `parks-update`, a shell function: `cd <clone> && git pull && npx -y npm@12.2.3 ci && npm run office:update`.
2. `cd apps/relay && npx wrangler deploy`.
3. `npm run office:publish-reporter` (and a paste into the cloud environment when the printed line changed).
4. `npm run office:restart`.

## Decisions

1. **Hook into `office:update`, leave the shell function alone.** `parks-update` ends in
   `npm run office:update`, and that code runs from the project folder, right after `git pull`. So the new steps
   ship by simply being on `main`. Nobody has to re-run the setup command or edit `~/.bashrc` / `~/.zshrc` on
   either computer (bash on the WSL machine, zsh on the second PC). Changing the function instead would need
   every computer to be touched once, and a computer that missed it would silently keep the old behaviour.
2. **Does this need a release? No.** The new steps run from the project folder, not from the installed office
   (`~/.parks-and-recs/versions/<tag>`). A release is only needed to move changes to the office server itself
   (what the background service runs). So this change takes effect on the next `parks-update` after it is merged.
   The relay and the reporter are also built from the project folder, never from a release.
3. **A small orchestrator with ports, in `packages/updater`** (`sync-cloud.ts`). It takes the outside world as
   small interfaces (Dependency Inversion, the same style as `update-office.ts`):
   - `repo`: `isOnCleanMain()` and `relayFingerprint()`.
   - `relay`: `isSignedIn()` and `deploy()`.
   - `reporter`: `build()` returns the checksum; `publish()` returns the setup line.
   - `state`: `read()` and `write()` of what this computer last did.
   - `settings`: whether the relay address and computer key exist.
   - `log`.
   Each step is one function, so adding a step later doesn't touch the others (Open/Closed). Tests use in-memory
   fakes, like the release updater's tests.
4. **"Changed" is decided from content, not from dates.**
   - Relay: the fingerprint is git's own tree hashes of `apps/relay` and `packages/core`
     (`git rev-parse HEAD:apps/relay HEAD:packages/core`), joined. The relay imports the shared core package, so
     both count. The pinned wrangler version lives in `apps/relay`, so it is covered too.
   - Reporter: the checksum the existing bundle build prints. It is the same value that appears in the setup line.
   - Last-done values are kept in `<office home>/cloud-sync.json` (`{ "relay": "...", "reporter": "..." }`),
     written only after a step succeeds, so a failure is retried on the next update. The file holds no secret.
5. **Safe to run from a messy clone.** Earlier, an old relay was deployed from a clone left on an old branch. So
   the relay and reporter steps run only when the folder is on `main`, matches `origin/main` after the pull, and
   has no unsaved changes under `apps/relay`, `packages/core`, `packages/hooks`, `team` and `scripts`
   (`git status --porcelain -- <those paths>`). Otherwise one line says why and they are skipped.
6. **Wrangler's output is never shown.** `wrangler whoami` exits 0 even when signed out, so "signed in" means
   its output does not say "not authenticated". The output includes the account email, so it is read, never
   printed. `wrangler deploy` is run with no input (stdin closed) so it can never wait on a prompt, and its
   output is captured and dropped; on failure the line says to run `npx wrangler deploy` in `apps/relay` to see
   why. The command is the repository's pinned wrangler (`node_modules/.bin/wrangler`), run with no shell.
7. **Restart only when needed.** `updateOffice` already restarts the service when it installs a new release. After a
   run that said "up to date" the orchestrator calls `restartOffice` once, so an edited `office.env` takes
   effect. A first install without a service, a port clash or a rollback is left as the updater reported it.
8. **The reporter step reuses the publish script.** `scripts/publish-reporter.mjs` gains `--json`, which prints
   `{ "hash": "...", "line": "..." }` and nothing else. It still reads the computer key from `office.env` and
   sends it only to the relay. The updater runs it as a child process (no shell, argument list), so the key
   handling stays in one place and isn't copied.
9. **First run on a computer.** With no `cloud-sync.json`, the reporter counts as changed and the relay as changed
   (a deploy is harmless to repeat). The line is printed with "if your cloud setup already shows this exact
   line, you have nothing to do". A second PC whose build gave a different checksum would also see this once;
   the relay keeps every published checksum, so both lines keep working.
10. **Commands.** `office:update` runs everything. A new `office:sync-cloud` (script in `package.json`, a
    `sync-cloud` word in the CLI) runs just the relay and reporter steps, for after `wrangler login`.
    `office:publish-reporter` stays for people who want only that.
11. **Exit code.** It reflects the office update, as today. A skipped or failed relay or reporter step prints its
    line but does not turn a good update into a failed one. The last line stays the office's address.

## Security

- Nothing new is sent anywhere: the relay deploy goes to Cloudflare through the owner's existing sign-in, the
  reporter goes to her own relay with the key already in `office.env`.
- No key is printed, logged or put in `cloud-sync.json`. The setup line holds the public relay address and a
  checksum. Cloudflare's output (account email) is never echoed.
- All child processes use argument lists, never a shell string.
- Deploys happen only from `main` with a clean relay folder, so a stray branch can't put unreviewed code online.
- Fails closed: any doubt (not signed in, not on main, no relay settings) means the step is skipped.

## Risks

- The reporter checksum could differ between computers if the bundler output differs; then each computer shows
  "changed" once. The extra line is harmless and the old one keeps working.
- `wrangler whoami`'s wording could change in a future version; then "signed in" would read true and the deploy
  would fail with the plain "failed" line instead of the sign-in line. The pinned version is tested.
- Deploy from a computer that is behind on `main` is prevented by the pull in `parks-update`; running
  `office:update` alone without a pull would use whatever is checked out.
