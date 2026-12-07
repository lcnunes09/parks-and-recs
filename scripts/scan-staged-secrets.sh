#!/bin/sh
# The commit check's secret scan (run by lefthook before each commit): looks for keys and passwords in the
# changes you are about to commit, and stops the commit if it finds one. `--redact` keeps the secret itself out
# of the message. CI runs the same scan on every push, so this only brings the bad news earlier.
#
# Uses gitleaks from PATH, or the one `bash scripts/setup.sh` installs in ~/.local/bin (found even when that
# folder is not on PATH yet).
GITLEAKS="$(command -v gitleaks 2>/dev/null || true)"
if [ -z "$GITLEAKS" ] && [ -x "$HOME/.local/bin/gitleaks" ]; then
  GITLEAKS="$HOME/.local/bin/gitleaks"
fi

if [ -z "$GITLEAKS" ]; then
  echo "gitleaks not installed: skipping local secret scan (CI will still run it). Install it with: bash scripts/setup.sh"
  exit 0
fi
exec "$GITLEAKS" git --staged --redact --no-banner
