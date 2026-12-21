# Design

## Version

CI runs `gitleaks/gitleaks-action@v3.0.0`, which uses its own hard-coded gitleaks 8.x. The starter pins
`GITLEAKS_VERSION="8.30.1"`, the newest 8.x release, so local and CI agree on rules. Bumping is a one-line PR.

## New step in `scripts/setup.sh`: `ensure_gitleaks`

Runs after the libraries step, before handing over to the Node setup.

1. **Already there.** `gitleaks` on `PATH`, or `~/.local/bin/gitleaks` from an earlier run. Major 8: report
   `already` with its version. Another major: report `needs_you` and leave it (it may be hers on purpose).
2. **Mac with Homebrew.** `brew install gitleaks`.
3. **Otherwise (Linux, WSL, Mac without Homebrew)** download into a `mktemp -d` folder, deleted afterwards:
   - platform from `uname -m`: `x86_64`/`amd64` → `x64`, `aarch64`/`arm64` → `arm64`, prefixed `linux_` or
     `darwin_`. Any other CPU: `needs_you`, "no download for this CPU".
   - `gitleaks_<v>_<platform>.tar.gz` and `gitleaks_<v>_checksums.txt` from
     `github.com/gitleaks/gitleaks/releases/download/v<v>/`, with `curl -fsSL --proto '=https'`.
   - the expected SHA-256 is the checksums line whose file name matches exactly; computed with `sha256sum`
     (Linux) or `shasum -a 256` (Mac). Missing or different: fail closed, install nothing.
   - extract only the `gitleaks` binary into `~/.local/bin` (created if needed), mode 755. No `sudo`.
4. **`PATH` hint.** If `~/.local/bin` is not on `PATH`, the `done` note adds the line to append to `~/.zshrc` or
   `~/.bashrc` (picked from `$SHELL`). The setup never edits shell files for this: the commit check does not need
   it, and Ubuntu's default `~/.profile` adds `~/.local/bin` at the next login anyway.

Any failure becomes a `needs_you` note and the setup continues: the scanner is a local early warning, and CI's
scan is the gate. The report line is "Secret scanner (gitleaks)".

**Trust.** The checksums file comes from the same release over HTTPS, so it catches a corrupted, truncated or
wrong download, not a compromised gitleaks release. Hard-coding the four checksums in the script would close that
gap at the cost of four more lines to update per bump; a possible follow-up.

## Commit check

The lefthook `secrets` job moves into `scripts/scan-staged-secrets.sh` (POSIX `sh`, testable). It uses `gitleaks`
from `PATH`, else `~/.local/bin/gitleaks`, and runs `gitleaks git --staged --redact --no-banner` as before. With
neither, it prints the hint (now "bash scripts/setup.sh") and lets the commit through.

## Tests

- `starter-script.test.ts`: a pretend release (real `.tar.gz` files and a checksums file) served by a pretend
  `curl`. Cases: Linux x64 install; ARM pick; `PATH` hint; tampered checksum installs nothing and the setup
  continues; existing 8.x left alone; other major not replaced; earlier install in `~/.local/bin` found; Mac with
  Homebrew; Mac without Homebrew; unknown CPU.
- `secret-scan-hook.test.ts`: gitleaks on `PATH`; only in `~/.local/bin`; a finding stops the commit; none
  installed lets it through with the hint.

No new dependency in the project; gitleaks is a tool on the computer, as CI already uses it.
