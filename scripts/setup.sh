#!/usr/bin/env bash
# Parks & Recs: set up the office on this computer, or finish setting it up. Safe to run again: each step
# checks first and does only what is missing.
#
# This part runs before Node exists, so it is plain bash (3.2-compatible, for macOS). It gets the tools and the
# project, then hands over to `npm run office:setup` (apps/server/src/setup), which does the rest and prints
# the report. See docs/install.md.
#
#   First time on a computer:  gh auth login
#                              bash <(gh api -H 'Accept: application/vnd.github.raw' \
#                                repos/lcnunes09/parks-and-recs/contents/scripts/setup.sh)
#   Inside your copy:          bash scripts/setup.sh [--ask-skipped]
set -euo pipefail

REPO="lcnunes09/parks-and-recs"
NODE_MIN="22.22.2"
NPM_PIN="npm@12.2.3"

# Lines for the final report, as "status|name|note" (statuses: done, already, skipped, needs_you).
STARTER_REPORT=""
note() { STARTER_REPORT="${STARTER_REPORT}$1|$2|${3:-}"$'\n'; }
say() { printf '%s\n' "$*"; }
stop() {
  printf 'Setup stopped: %s\n' "$*" >&2
  exit 1
}
ask_yes() {
  local answer=""
  printf '%s [Y/n] ' "$1"
  read -r answer || true
  case "$answer" in "" | y | Y | yes | Yes | YES) return 0 ;; *) return 1 ;; esac
}

# True when version $1 is at least $2 (both like 22.22.2, an optional leading "v" is ignored).
version_at_least() {
  local IFS=.
  # shellcheck disable=SC2206 # splitting on dots is the point
  local have=(${1#v}) want=(${2#v})
  local i
  for i in 0 1 2; do
    local h=${have[$i]:-0} w=${want[$i]:-0}
    h=${h%%[!0-9]*} w=${w%%[!0-9]*}
    if ((${h:-0} > ${w:-0})); then return 0; fi
    if ((${h:-0} < ${w:-0})); then return 1; fi
  done
  return 0
}

detect_os() {
  case "$(uname -s)" in
    Darwin) OS=mac ;;
    Linux) OS=linux ;;
    *) stop "this computer is not a Mac or Linux. On Windows, run this inside Ubuntu (see docs/windows-wsl.md)." ;;
  esac
}

# The project's folder: PARKS_DIR, or the copy this script lives in, or ~/dev/parks-and-recs.
project_dir() {
  if [ -n "${PARKS_DIR:-}" ]; then
    printf '%s' "$PARKS_DIR"
    return
  fi
  local here
  here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." 2>/dev/null && pwd || true)"
  if [ -n "$here" ] && [ -f "$here/package.json" ] && grep -q '"name": "parks-and-recs"' "$here/package.json"; then
    printf '%s' "$here"
  else
    printf '%s' "$HOME/dev/parks-and-recs"
  fi
}

install_with_package_manager() { # $1: Homebrew formula, $2: apt package
  if [ "$OS" = mac ]; then
    command -v brew >/dev/null 2>&1 || stop "Homebrew is needed to install $1. Get it from https://brew.sh, then run this again."
    brew install "$1"
  else
    command -v apt-get >/dev/null 2>&1 || stop "please install $2 yourself, then run this again."
    ask_yes "Install $2 now? This uses sudo and may ask for your password." || stop "$2 is needed."
    sudo apt-get install -y "$2"
  fi
}

ensure_git_and_gh() {
  if git --version >/dev/null 2>&1; then
    note already "git"
  else
    if [ "$OS" = mac ]; then stop "git is missing. Run: xcode-select --install, then run this again."; fi
    install_with_package_manager git git
    note done "git"
  fi
  if gh --version >/dev/null 2>&1; then
    note already "GitHub CLI"
  else
    install_with_package_manager gh gh
    note done "GitHub CLI"
  fi
  if gh auth status >/dev/null 2>&1; then
    note already "GitHub sign-in"
  else
    say "Sign in to GitHub, so the setup can fetch your private project and its releases:"
    gh auth login
    note done "GitHub sign-in"
  fi
}

ensure_project() {
  local dir="$1"
  if [ -d "$dir/.git" ]; then
    if git -C "$dir" pull --ff-only --quiet; then
      note already "Project" "$dir, now up to date"
    else
      note needs_you "Project" "git pull failed in $dir; see 'Update to the latest release' in docs/install.md"
    fi
  else
    [ -e "$dir" ] && stop "$dir exists but is not a copy of the project. Move it, or set PARKS_DIR to another folder."
    mkdir -p "$(dirname "$dir")"
    gh repo clone "$REPO" "$dir"
    note done "Project" "$dir"
  fi
}

node_version() { node --version 2>/dev/null || true; }

ensure_node() {
  local have
  have="$(node_version)"
  if [ -n "$have" ] && version_at_least "$have" "$NODE_MIN"; then
    note already "Node" "$have"
    return
  fi
  say "This needs Node $NODE_MIN or newer (found: ${have:-none})."
  if [ "$OS" = mac ]; then
    command -v brew >/dev/null 2>&1 || stop "install Node 22 from https://nodejs.org (or Homebrew), then run this again."
    brew install node@22
    brew link --overwrite --force node@22
  else
    command -v apt-get >/dev/null 2>&1 || stop "install Node 22 from https://nodejs.org, then run this again."
    ask_yes "Install Node 22 now (from NodeSource, as in docs/windows-wsl.md)? This uses sudo and may ask for your password." ||
      stop "Node 22 is needed."
    curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
    sudo apt-get install -y nodejs
  fi
  hash -r
  have="$(node_version)"
  { [ -n "$have" ] && version_at_least "$have" "$NODE_MIN"; } || stop "Node is still ${have:-missing} after installing. Open a new terminal and run this again."
  note done "Node" "$have"
}

# npm ci only when the project's library list changed since the last install here.
ensure_libraries() {
  local dir="$1" marker="$1/node_modules/.parks-setup-lock"
  if [ -f "$marker" ] && cmp -s "$dir/package-lock.json" "$marker"; then
    note already "Project libraries"
    return
  fi
  (cd "$dir" && npx -y "$NPM_PIN" ci)
  cp "$dir/package-lock.json" "$marker"
  note done "Project libraries" "installed with $NPM_PIN"
}

main() {
  detect_os
  [ -t 0 ] || say "Tip: run this as 'bash <(…)' or 'bash scripts/setup.sh', so it can ask you questions."
  local dir
  dir="$(project_dir)"
  ensure_git_and_gh
  ensure_project "$dir"
  ensure_node
  ensure_libraries "$dir"
  cd "$dir"
  PARKS_SETUP_STARTER="$STARTER_REPORT" exec node "$dir/apps/server/src/setup/cli.ts" "$@"
}

main "$@"
