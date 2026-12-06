# Design: Find the office link

## Decisions

1. **Plain address, not the key.** The updater's last line names `http://localhost:<port>/`. The key stays only
   in `office:open`'s output, because update logs get pasted into chats and issues.
2. **One place builds the address.** The server's config already reads `OFFICE_PORT` with a default of 4317.
   The updater reads the same setting through a small shared function, so the two can't disagree.
3. **Printed even when nothing changed.** "Already up to date" also ends with the address, because that is
   when you are most likely looking for it.
