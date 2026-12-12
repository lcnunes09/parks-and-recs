# Letting Rosa release a project

Rosa, the Release keeper, can add a tag and publish a release with notes for any project you connect to her. She
cannot merge, change code or touch branches. This page is the one-time setup, about 15 minutes. Nothing here is
secret except the key file in step 3.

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

2. **Install the App** on each project you want her to release, and only those.
3. **Save the key** as `~/.parks-and-recs/rosa.pem` on the computer where the office runs (`chmod 600`). That
   folder is the office's own settings folder in your home folder, outside the repository clone, so git never sees the
   key. As a safety net, the repository also ignores every `*.pem` file. Never paste the key in a chat, copy it into the
   clone or put it in a cloud environment.
4. **Set the main-line rule** in each project (Settings, Rules, Rulesets): target the default branch, turn on
   **Require a pull request before merging**, and leave Rosa's App **off the bypass list**.
5. **Tell the office** by adding three lines to `~/.parks-and-recs/office.env`, then `npm run office:restart`:

   ```
   ROSA_GITHUB_APP_ID=<the App ID>
   ROSA_GITHUB_APP_KEY_FILE=/home/<you>/.parks-and-recs/rosa.pem
   ROSA_RELEASE_REPOS=<owner>/<project>,<owner>/<other-project>
   ```

Without all three lines the office has no release door at all.

## Asking for a release

Rosa (or you, from a script) opens a Release card with `POST /releases` on the office (it needs the office key):

```
curl -X POST -H "Authorization: Bearer $OFFICE_TOKEN" -H "Content-Type: application/json" \
  -d '{"repo":"<owner>/<project>"}' http://127.0.0.1:4317/releases
```

Optional fields: `"version":"v1.2.0"` and `"mustGoFirst":[12,15]` (pull request numbers that must be merged first).
The card shows the version, the notes, the checks and what the release will start. Pressing **Release** in an office
window is the only approval; nothing sent over the network can press it.

## If a check cannot be answered

Rosa publishes nothing, saves a draft release on GitHub when she can, and shows the notes and the reason.
