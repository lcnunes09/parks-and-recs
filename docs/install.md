# Installing and updating the office

The office runs only on your computer. "Deploying" a new version means installing it there, safely.

## Update to the latest release

```bash
npm run office:update
```

What happens, step by step:

1. Asks GitHub (with your own `gh` login) for the latest release.
2. Downloads the package and its checksum, and checks they match. If they do not, it stops and installs nothing.
3. Unpacks it next to the version you are running, in `~/.parks-and-recs/versions/<version>/`.
4. Switches `~/.parks-and-recs/current` to the new version and restarts the office.
5. Waits up to 30 seconds for the office to answer at `http://127.0.0.1:4317/health`.
   - Healthy: keeps the new version and the one before it, and deletes older ones.
   - Not healthy: switches back to the previous version automatically.

Your data (the event history and settings) lives outside the version folders, so updates never touch it.

## Go back to the previous version

```bash
npm run office:rollback
```

## What you need

- Node 22 and the GitHub CLI (`gh auth login` once).
- Settings you can change with environment variables: `OFFICE_HOME` (default `~/.parks-and-recs`) and
  `OFFICE_PORT` (default `4317`).

## Not ready yet

The office server and its background service (launchd on macOS, systemd on Linux) arrive with the
"local server" change. Until then, `office:update` downloads and installs correctly but cannot restart or
health-check anything: it stops with an error at the restart step, leaving the new version installed but not
running.

## Publishing a release (owner)

On GitHub: Releases → Draft a new release → choose a tag such as `v0.1.0` → Generate release notes →
Publish. The Release workflow re-checks that code and attaches the package and its checksum.
