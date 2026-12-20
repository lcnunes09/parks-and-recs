# Letting the office see pull request state (read-only)

The office can tell when a pull request is merged or closed. It uses that to count a merged step as approved and to
move finished work to the Archive. It only **reads**: it never comments, reviews, labels or merges, and it keeps
only the repository, number, branch, state and time of each pull request (never the title, text, author or code).

Without this setup nothing breaks: the office works from its threads alone, and a step with a pull request keeps its
link to GitHub.

## One-time setup (about two minutes)

1. On GitHub: **Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token**.
2. Resource owner: you. Repository access: **Only select repositories**, then pick this repository and any other you want the office to read (see "Which repositories are read").
3. Permissions: **Pull requests: Read-only** (Metadata read-only is added for you). Nothing else.
4. Choose a short expiry (90 days is fine) and copy the token (it starts with `github_pat_`).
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
