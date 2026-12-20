# Letting the office see pull request state (read-only)

The office can tell when a pull request is merged or closed. It uses that to count a merged step as approved and to
move finished work to the Archive. It only **reads**: it never comments, reviews, labels or merges, and it keeps
only the repository, number, branch, state and time of each pull request (never the title, text, author or code).

Without this setup nothing breaks: the office works from its threads alone, and a step with a pull request keeps its
link to GitHub.

## One-time setup (about two minutes)

1. On GitHub: **Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token**.
2. Resource owner: you. Repository access: **Only select repositories**, then pick the repositories you list below.
3. Permissions: **Pull requests: Read-only** (Metadata read-only is added for you). Nothing else.
4. Choose a short expiry (90 days is fine) and copy the token (it starts with `github_pat_`).
5. Add one line to `~/.parks-and-recs/office.env` on the computer that runs the office:

   ```
   GITHUB_READ_TOKEN=github_pat_...
   ```

6. List the repositories in `team/roster.yaml` under `github_repos:` as `owner/name` (the file already lists this
   repository). The office reads nothing that is not on that list.
7. Restart the office (`parks-update` does it).

## How it behaves

- It checks about once a minute, and less often while nothing changes (up to every 10 minutes).
- If GitHub cannot be reached, the office keeps the last answer and, after three failed tries, treats it as old and
  starts nothing new from it.
- If GitHub refuses the token (expired or too narrow), the office treats GitHub as not connected until you fix it.
- The token stays in `office.env` (never committed, never sent to the browser, never logged).
- That file lives in your home folder, **never inside the project folder**. If you made one in the project by hand,
  move it with `sh scripts/move-office-env.sh` (it never overwrites, makes the file private and shows no values).
  Git ignores it there, and the commit check stops it, but the safest place is the home folder.
