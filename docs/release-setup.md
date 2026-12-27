# Letting Rosa release a project

Rosa, the Release keeper, can add a tag and publish a release with notes for any project you connect to her. She
cannot merge, change code or touch branches. This page is the one-time setup, about 15 minutes. Nothing here is
secret except the key file in step 3. What a project's own agents do to ask for a release is in
[Working with Parks & Recs](working-with-parks-and-recs.md#releases).

## Why it takes three steps

GitHub has no "releases only" permission: creating a release sits under **Contents: write**, which can also push
code. So the limit is built in three layers (the third is the one that matters most):

1. **The office door** offers Rosa only two actions: look at a project, and publish one release you approved.
2. **Her own GitHub App**, installed only on the projects you pick, with short-lived tokens.
3. **A rule on the main line** that needs a pull request and does **not** let Rosa's App skip it. Even with Contents
   write, GitHub then refuses her any push or merge to the main line.

## One-time steps

1. **Create the App** (GitHub, Settings, Developer settings, GitHub Apps, New GitHub App) and fill the form like this.
   Anything not listed stays as GitHub shows it:

   | Field on the form                                                                                                                | What to enter                                                                                                                                                                                                                                                       |
   | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | GitHub App name                                                                                                                  | Any name that is yours alone, for example `<your-name>-rosa-releases`                                                                                                                                                                                               |
   | Description                                                                                                                      | Optional. One line saying it publishes releases for the office                                                                                                                                                                                                      |
   | **Homepage URL** (required)                                                                                                      | The address of the office's repository, for example `https://github.com/<owner>/parks-and-recs`. GitHub insists on a web address here; the App never uses it                                                                                                        |
   | Callback URL, Setup URL                                                                                                          | Leave empty                                                                                                                                                                                                                                                         |
   | Expire user authorization tokens, Request user authorization (OAuth) during installation, Enable Device Flow, Redirect on update | Leave as shown (the App never signs anyone in)                                                                                                                                                                                                                      |
   | **Webhook: Active**                                                                                                              | **Untick it.** Rosa asks GitHub when she needs something; GitHub never calls the office. With it unticked, Webhook URL and Secret are not needed                                                                                                                    |
   | Repository permissions                                                                                                           | Contents **Read and write**, Metadata **Read-only**, Pull requests **Read-only**, Checks **Read-only**, Commit statuses **Read-only**, Actions **Read-only**, Administration **Read-only** (only to read the rule's bypass list). Everything else stays "No access" |
   | Organization and account permissions                                                                                             | Leave all as "No access"                                                                                                                                                                                                                                            |
   | Subscribe to events                                                                                                              | Nothing (it only appears when a webhook is on)                                                                                                                                                                                                                      |
   | Where can this GitHub App be installed?                                                                                          | **Only on this account**                                                                                                                                                                                                                                            |

   Press **Create GitHub App**. On the page that opens, note the **App ID**, then under "Private keys" press
   **Generate a private key**. GitHub downloads a `.pem` file: that is the key for step 3.

2. **Install the App** on each project you want her to release, and only those ("Only select repositories"). For a
   project that is not connected yet, this is the one step that stays yours: see
   [A new project connects itself](#a-new-project-connects-itself).
3. **Save the key** as `~/.parks-and-recs/rosa.pem` on the computer where the office runs (`chmod 600`). That
   folder is the office's own settings folder in your home folder, outside the repository clone, so git never sees the
   key. As a safety net, the repository also ignores every `*.pem` file. Never paste the key in a chat, copy it into the
   clone or put it in a cloud environment.
4. **Tell the office** by adding two lines to `~/.parks-and-recs/office.env`, then `npm run office:restart`:

   ```
   ROSA_GITHUB_APP_ID=<the App ID>
   ROSA_GITHUB_APP_KEY_FILE=/home/<you>/.parks-and-recs/rosa.pem
   ```

   Without these two lines the office has no release door at all. A third line,
   `ROSA_RELEASE_REPOS=<owner>/<project>`, is optional: it names projects that are on Rosa's list from the start.
   The office adds every other project to the list itself (next section).

## A new project connects itself

For a project that is not on Rosa's list yet, install the App on it (step 2) and let a thread in that project ask for a
release. The office then does the rest by itself, with no file to edit and no restart:

1. It sees the App on the project and adds the project to Rosa's list. The list it adds to is its own file,
   `rosa-added-projects.json`, next to the office's database (never `office.env`, which holds your settings).
2. It makes the main-line rule: a pull request is required and nobody is on the skip list. It uses your own GitHub
   sign-in on this computer (the `gh` command, signed in with `gh auth login`), only for this, and never Rosa's App,
   which keeps read-only access to Administration. It never edits a rule that exists: if the main line has a rule that
   does not need a pull request, or one Rosa's App can skip, the card says so and links it.
3. It reads again to confirm, then sends the waiting request on. The asking thread reads `accepted`.

While this happens, a **Connect** card (on the release board, and as a line in the Control tower's Connections card)
shows the three pieces and ticks them as they come in place. It never counts as Needs you. **Not now** holds it for a
day. If your GitHub sign-in cannot make the rule (not signed in, not allowed, or a private project on the free plan),
the card says so and links the page to add the rule by hand. To undo the rule later, use the card's "Undo the rule in
GitHub" link: the office never deletes a rule.

Releasing itself is unchanged: only your own press of **Release** in an office window publishes.

## Asking for a release from a cloud thread

A cloud thread, normally the Release keeper's, asks through the relay. Nothing runs on your computer for this: your
office reads the relay on its next sync (within about a minute while it is on), checks the request and opens the
Release card itself.

In the cloud thread, the Release keeper runs the reporter it already has:

```
node ~/.claude/parks-and-recs/reporter.mjs release-request <owner>/<project> [v1.2.0] [--line "one short line"]
node ~/.claude/parks-and-recs/reporter.mjs status <request id>
```

The first command prints `waiting <id>` or `not sent: <the reason>`. The second prints one word: `waiting`,
`card-open`, `released` (with the public release link), `not-now`, `held`, `dismissed`, `stopped` (with the reason),
`expired`, `refused`, `replaced` or `accepted` (a project that was not connected finished connecting and its request went on to a card). Both always end without an error, so a thread is never held up.

What the office checks, in order: the request is not older than a day; the project is on Rosa's list (the settings line plus the projects the office added); the
thread is one the office has heard from in the last day, in this project, reporting as the Release keeper (anything
else is held in the "Asked, not recognised" list); the same version was not answered Not now in the last day; no card is
already open for the project. Then the usual release checks run when the card opens, and again when you press.

What a request can never do: publish, approve, edit a card or reach GitHub. Only your own press of **Release** in an
office window publishes. One request waits per project (a newer one replaces it), five wait in total, and a request
lapses after a day while your computer is off.

Setup, once per computer: the office needs the relay lines it already uses (`OFFICE_RELAY_URL`,
`OFFICE_RELAY_READ_KEY`, `OFFICE_RELAY_COMPUTER_KEY`) and Rosa's door above. The relay must be updated once
(`parks-update` does it with your Cloudflare sign-in), and your office restarted (`parks-update` does that too).

## After the release: is it ready to install?

The install file (the package and its checksum) is attached by the Release workflow a few minutes after you publish.
Until then `parks-update` has nothing to install. So the done card, and the **Last release** cell of the Releases
table, show one quiet status (it never goes into Needs you, never lights the lantern and never makes a sound):

| Status                               | What it means                                                                                                                                         | What to do                                                                           |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Published, building the install file | Both files are not attached yet. The office looks again by itself: every 30 seconds for 10 minutes, then every 2 minutes, and stops after 30 minutes. | Nothing.                                                                             |
| Ready: run parks-update              | Both files are attached.                                                                                                                              | Run `parks-update` on your computer.                                                 |
| The install file did not appear      | 20 minutes passed without both files. The build may have failed.                                                                                      | Open the build on GitHub and choose **Re-run all jobs**, then press **Check again**. |
| Installed on (computer name)         | This computer already runs that version.                                                                                                              | Nothing.                                                                             |

Rosa only reads the release (a read-only look at `releases/tags/<tag>` through the same door she already uses); she
never needs a new permission. If GitHub cannot be reached the card keeps the last status with an "As of" time. If
GitHub refuses the read (for example her access was removed) the office stops looking and says so; fix her access and
press **Check again**. **Check again** is offered from minute 20 and after a refusal.

`parks-update` uses the same rule. Under 20 minutes it says "The install file is still being built, try again in a few
minutes" and changes nothing. Only after that does it tell you to re-run the Release workflow.

## Asking for a release from your own computer

This is the fallback, and the way a script on your computer can open a card. Rosa (or you) opens a Release card with
`POST /releases` on the office (it needs the office key):

```
curl -X POST -H "Authorization: Bearer $OFFICE_TOKEN" -H "Content-Type: application/json" \
  -d '{"repo":"<owner>/<project>"}' http://127.0.0.1:4317/releases
```

Optional fields: `"version":"v1.2.0"` and `"mustGoFirst":[12,15]` (pull request numbers that must be merged first).
The card shows the version, the notes, the checks and what the release will start. Pressing **Release** in an office
window is the only approval; nothing sent over the network can press it.

## If a check cannot be answered

Rosa publishes nothing, saves a draft release on GitHub when she can, and shows the notes and the reason.

## If a command says the libraries are not installed

Commands such as `npm run office:publish-reporter` need the project's libraries. If npm is older than the project
needs (12.2.3 or later 12.x), `npm ci` installs nothing, and the command now says so in one plain line. Run
`npx -y npm@12.2.3 ci` in the clone, then try again. Never update npm globally; `parks-update` does this install too.
