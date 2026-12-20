#!/bin/sh
# The commit check's secret scan (run by lefthook before each commit): looks for keys and passwords in the
# changes you are about to commit, and stops the commit if it finds one. `--redact` keeps the secret itself out
# of the message. CI runs the same scan on every push, so this only brings the bad news earlier.
#
# Uses gitleaks from PATH, or the one `bash scripts/setup.sh` installs in ~/.local/bin (found even when that
# folder is not on PATH yet).
# Keys belong in ~/.parks-and-recs/office.env, outside the project. A key file (anything ending in .env except
# an example) inside the project is stopped when staged, and warned about when it is merely sitting there.
MOVE_HINT="The real file is ~/.parks-and-recs/office.env. Move it safely with: sh scripts/move-office-env.sh"
if command -v git >/dev/null 2>&1; then
  STAGED_KEYS="$(git diff --cached --name-only 2>/dev/null | grep -E '(^|/)[^/]*\.env$' | grep -vE '\.env\.example$' || true)"
  if [ -n "$STAGED_KEYS" ]; then
    printf 'Commit stopped: a key file is staged:\n%s\n%s\n' "$STAGED_KEYS" "$MOVE_HINT" >&2
    echo "To unstage it: git restore --staged <file>" >&2
    exit 1
  fi
  ROOT="$(git rev-parse --show-toplevel 2>/dev/null || true)"
  if [ -n "$ROOT" ] && [ -f "$ROOT/office.env" ]; then
    printf 'Warning: office.env sits inside the project folder, where it could be committed by mistake.\n%s\n' "$MOVE_HINT" >&2
  fi
fi

GITLEAKS="$(command -v gitleaks 2>/dev/null || true)"
if [ -z "$GITLEAKS" ] && [ -x "$HOME/.local/bin/gitleaks" ]; then
  GITLEAKS="$HOME/.local/bin/gitleaks"
fi

if [ -z "$GITLEAKS" ]; then
  echo "gitleaks not installed: skipping local secret scan (CI will still run it). Install it with: bash scripts/setup.sh"
  exit 0
fi
exec "$GITLEAKS" git --staged --redact --no-banner
