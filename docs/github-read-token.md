# Letting the office see pull request state (read-only)

The office can tell when a pull request is merged or closed. It uses that to count a merged step as approved and to
move finished work to the Archive. It only **reads**: it never comments, reviews, labels or merges, and it keeps
only the repository, number, branch, state and time of each pull request (never the title, text, author or code).

Without this setup nothing breaks: the office works from its threads alone, and a step with a pull request keeps its
link to GitHub.

## One-time setup (about two minutes)

1. On GitHub: **Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token**.
2. Resource owner: you. Repository access: **Only select repositories**, then pick this repository and any other you want the office to read (see "Which repositories are read").
3. Permissions: **Pull requests: Read-only** (Metadata read-only is added for you). Nothing else, and never a write
   permission. You can also add **Commit statuses: Read-only** for legacy commit statuses, but GitHub does **not**
   offer a **Checks** permission on fine-grained tokens (searching `checks` shows "No items available"; GitHub
   restricts `Checks` to GitHub Apps and Classic tokens). To read GitHub Actions check runs today, create a **Classic
   token** (**Personal access tokens, Tokens (classic)**) with `repo` (or `public_repo` for public repositories only)
   instead — noting that Classic tokens grant broader access than read-only fine-grained tokens, even though Parks &
   Recs only ever sends `GET` requests (see "Pull request health on rows" below).
4. Choose a short expiry (90 days is fine) and copy the token (it starts with `github_pat_` for a fine-grained
   token, or `ghp_` for a Classic token).
5. Save it on the computer that runs the office. Paste this into a terminal, then paste the token when it asks
   (nothing shows while you paste; press Enter). It replaces an older token line if there is one:

   ```
   printf 'Paste the GitHub token, then press Enter: '; stty -echo; read T; stty echo; echo; f=~/.parks-and-recs/office.env; touch "$f"; chmod 600 "$f"; { grep -v '^GITHUB_READ_TOKEN=' "$f"; printf 'GITHUB_READ_TOKEN=%s\n' "$T"; } > "$f.new" && mv "$f.new" "$f"; chmod 600 "$f"; unset T
   ```

6. Restart the office (`parks-update` does it).

## Which repositories are read

You do not list anything for the repository you cloned: the office reads that one by itself, from the address the
clone came from (`git remote get-url origin`). To read the others you already keep on this computer, run this in a
terminal in the office folder, with nothing after it:

```
npm run office:github-repos
```

It looks one level down in `~/dev` (add `-- --root /full/path` for another folder), reads only each project's git
`origin` address (never your files), shows the github.com repositories it found that are not read yet, and saves them
only after you answer `y`. The Control tower card also names any it has found but is not reading yet.

To add one by hand instead, once per repository (or several names at once):

```
npm run office:github-repos -- add owner/name
```

It saves them in `~/.parks-and-recs/office.env` (readable only by you), so you never edit a file by hand, and then
tells you to restart the office. Two more commands: `-- list` shows what is read and where each came from, and
`-- remove owner/name` stops reading one.

The token must cover each repository (step 2). The Control tower has a "Pull requests on GitHub" card that shows,
for each repository, whether it is read, waiting for its first read, or not read because the token cannot see it.

`team/roster.yaml` may also have an optional `github_repos:` list for repositories everyone who uses that file
should read. Normally leave it out.

## Pull request health on rows (optional permissions)

For each **open pull request that is not a draft**, the office also reads whether it merges cleanly with `main` and
whether its checks have passed, failed or are still running. A thread row and its Board entry then show one quiet chip
next to the pull request badge, the first that applies: **Needs an update from main** (merge conflicts), **Checks
failing**, **Checks running** (at least one check queued or in progress, no conflict, no failure; slate with a dashed
edge, no count) or **Ready to merge** (checks passed and no conflicts). "Checks running" adds "· read N min ago" only
when the office's last look at that pull request is more than 5 minutes old, and it goes away once the reading is
too old to trust. Nothing else shows: a draft, a repository with no checks, or "GitHub has not worked it out yet"
show no chip. A chip never adds anything to Needs you, the lantern, a sound or
the tab count, and the office never fixes, updates, re-runs or merges anything because of it.

What each part needs:

| What shows                                     | Token permission                                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Needs an update from main                      | Fine-grained token with **Pull requests: Read-only** (already in the setup above), or Classic `repo` / `public_repo`                  |
| Legacy commit statuses only                    | Add **Commit statuses: Read-only** on a fine-grained token (does not include GitHub Actions check runs)                               |
| Checks failing, Checks running, Ready to merge | **Classic token** with `repo` (or `public_repo` for public repositories only); GitHub does not expose `Checks` on fine-grained tokens |

Without a token that can read checks nothing breaks: rows still show **Needs an update from main**, never "Checks
running", "Checks failing" or "Ready to merge" (the office will not guess), and the Control tower's "Pull requests on GitHub" card shows
one quiet dashed note naming the repositories where checks cannot be read. Fine-grained tokens cannot add `Checks`
(searching for it shows "No items available"). To allow reading GitHub Actions check runs, create a Classic token
(**Settings, Developer settings, Personal access tokens, Tokens (classic), Generate new token**) with `repo` (or
`public_repo` for public repositories only), replace the token with step 5 above, and restart the office. Classic
tokens grant broader access than read-only fine-grained tokens even though Parks & Recs only ever sends `GET`
requests.

Only `GET` requests are made. Check names, logs, reasons, titles and authors are never read into the office, only
whether checks passed, failed or are running. Per reading it looks at no more than 20 open pull requests, each at most
every 2 minutes (it looks again at once when a pull request gets a new commit), and it slows to every 10 minutes when
GitHub says the hourly allowance is below 500, and waits for the reset when it is used up.

## When a row says "Checks not read"

An open pull request that the office could not read shows a quiet grey **Checks not read** line next to its badge
(on a Threads row and on a Board card). It is not a result: it only means the office has no reading, so it never says
a pull request is fine. Hover it, focus it, or tap it for the reason, and use the fix below:

| Reason shown                                                 | What to do                                                                                                                                                           |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The read token cannot see this repository.                   | Edit the token on GitHub and add that repository under "Repository access".                                                                                          |
| The read token cannot read checks.                           | Fine-grained tokens cannot include `Checks`. Use a Classic token with `repo` (or `public_repo` for public repos), save it with step 5 above, and restart the office. |
| Reading this pull request failed. The office will try again. | Nothing to do; it is tried again on the next reading.                                                                                                                |
| Not read yet. It is next in line.                            | Nothing to do; each reading looks at 20 pull requests at most, so a busy project catches up in turn.                                                                 |

A pull request with conflicts keeps its **Needs an update from main** chip. The not-read line never counts in Needs
you and makes no sound. The "Ready to merge" list counts only pull requests whose checks were read, and ends with
"N not read" when some were not.

## How it behaves

- It checks about once a minute, and less often while nothing changes (up to every 10 minutes).
- If GitHub cannot be reached, the office keeps the last answer and, after three failed tries, treats it as old and
  starts nothing new from it.
- If GitHub refuses the token (expired or too narrow), the office treats GitHub as not connected until you fix it.
- The token stays in `office.env` (never committed, never sent to the browser, never logged).
- That file lives in your home folder, **never inside the project folder**. If you made one in the project by hand,
  move it with `sh scripts/move-office-env.sh` (it never overwrites, makes the file private and shows no values).
  Git ignores it there, and the commit check stops it, but the safest place is the home folder.

## Checking that it works

The Control tower shows one quiet line under "Pull requests on GitHub": how many repositories are read and when the
last check was, or why it is not reading. To ask GitHub the same question from a terminal in the office folder
(it prints whether a token is set, never the token):

```
npm run office:github-repos -- status
npm run office:github-repos -- status owner/repo#12
```

The second form also says what GitHub reports for that one pull request (open, draft, merged or closed).

The command also checks repositories the office heard of from thread notes (marked "from notes"). It asks the
running office on this computer for their names, so keep the office running when you use it. Each repository is
tracked on its own: if one cannot be reached three times in a row it is marked on its own line in the Control tower,
and the other repositories keep their check chips and "Ready to merge" entries.
