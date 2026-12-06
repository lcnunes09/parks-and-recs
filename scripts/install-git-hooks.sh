#!/bin/sh
# Installs this project's local guard rails (git hooks run by lefthook, see lefthook.yml). npm runs it as the
# "prepare" step of `npm install` and `npm ci`, and so does scripts/setup.sh.
#
# Some people send the hooks of all their projects to one personal folder (a global core.hooksPath). lefthook
# refuses to install then, which used to stop the whole install. In that case this project keeps its own hooks
# in its own .git/hooks folder, set for this copy only. Global git settings and the personal folder are never
# changed. See openspec/changes/install-with-own-git-hooks-folder/design.md.
set -eu

if ! git rev-parse --git-dir >/dev/null 2>&1; then
  echo "Git hooks: not a git copy, so there is nothing to install."
  exit 0
fi

any_hooks="$(git config --get core.hooksPath || true)"
if [ -z "$any_hooks" ]; then
  exec lefthook install
fi

local_hooks="$(git config --local --get core.hooksPath || true)"
case "$local_hooks" in
  "" | */.git/hooks | .git/hooks) ;; # not set, or set by this script (possibly before the copy moved)
  *)
    echo "Git hooks: this copy uses its own hooks folder ($local_hooks), so the project's guard rails were skipped."
    echo "The same checks still run on GitHub for every pull request."
    exit 0
    ;;
esac

own_hooks="$(git rev-parse --path-format=absolute --git-common-dir)/hooks"
git config --local core.hooksPath "$own_hooks"

# lefthook's own note on --force names the personal folder, which is misleading, so show it only on failure.
if ! output="$(lefthook install --force 2>&1)"; then
  printf '%s\n' "$output" >&2
  exit 1
fi
echo "Git hooks: your git settings send hooks to a personal folder, so this project keeps its own in"
echo "$own_hooks. Your personal folder and your other projects are not changed."
