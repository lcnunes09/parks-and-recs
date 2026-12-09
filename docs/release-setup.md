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

1. **Create the App** (GitHub, Settings, Developer settings, GitHub Apps, New). Name it for Rosa. No webhook. Permissions
   (repository): Contents **Read and write**, Metadata read, Pull requests read, Checks read, Commit statuses read,
   Actions read, Administration read (only to read the rule's bypass list). Nothing else. Create it, note the **App ID**,
   and **Generate a private key** (a `.pem` file).
2. **Install the App** on each project you want her to release, and only those.
3. **Save the key** as `~/.parks-and-recs/rosa.pem` on the computer where the office runs (`chmod 600`). Never commit
   it, paste it in a chat or put it in a cloud environment.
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
