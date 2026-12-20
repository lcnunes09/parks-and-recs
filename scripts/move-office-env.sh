#!/bin/sh
# Moves an office.env that sits inside the project folder to its real home, ~/.parks-and-recs/office.env,
# where a careless `git add .` can never reach it.
#
#   sh scripts/move-office-env.sh
#
# Safe by design: it never overwrites a file that is already in the real place (it stops and leaves both
# alone), makes the moved file readable only by you (mode 600), and never prints what is inside it.
# An optional first argument names the project folder (the default is the one this script sits in).
set -eu

PROJECT="${1:-$(cd "$(dirname "$0")/.." && pwd)}"
HOME_DIR="${OFFICE_HOME:-$HOME/.parks-and-recs}"
FROM="$PROJECT/office.env"
TO="$HOME_DIR/office.env"

if [ ! -f "$FROM" ]; then
  echo "Nothing to move: there is no office.env inside $PROJECT."
  exit 0
fi

if [ -e "$TO" ]; then
  echo "Not moved: $TO already exists, and this never overwrites it." >&2
  echo "Compare the two files yourself (without sharing them), copy any line you need into the real one," >&2
  echo "then delete the copy inside the project: rm \"$FROM\"" >&2
  exit 1
fi

umask 077
mkdir -p "$HOME_DIR"
chmod 700 "$HOME_DIR"
mv "$FROM" "$TO"
chmod 600 "$TO"
echo "Moved. Your keys file is now $TO (readable only by you). Run: npm run office:restart"
