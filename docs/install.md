# Installing and updating the office

The office runs only on your computer. "Deploying" a new version means installing it there, safely.

> **On Windows?** Follow [Running the office on Windows (with WSL)](windows-wsl.md) instead of the
> first-time setup below. Everything after that works the same.

## Set up a computer with one command

This is the quickest way, on a new computer or one that is half set up. It works in Ubuntu on Windows (bash or
zsh) and on a Mac. On Windows, do steps 1 and 2 of [the WSL guide](windows-wsl.md) first.

Replace `<your-github-name>` with the GitHub name of the copy you run: `lcnunes09` for the original project, or
your own name if you forked it (see [Forks, clones and new computers](#forks-clones-and-new-computers)).

Once per computer, sign in to GitHub (on a Mac without `gh`, run `brew install gh` first). Then run the setup:

```bash
gh auth login
bash <(gh api -H 'Accept: application/vnd.github.raw' repos/<your-github-name>/parks-and-recs/contents/scripts/setup.sh)
```

Already have the project on this computer? This does the same, and also asks again for any key you skipped
before:

```bash
cd ~/dev/parks-and-recs && bash scripts/setup.sh --ask-skipped
```

Use it whenever a guide asks you to add a relay address or a key: you never need to open `office.env` in an
editor.

It gets the project into `~/dev/parks-and-recs` (or brings your copy up to date), installs Node 22 if needed (it
asks first when that needs your password), installs the project's libraries with npm 12, installs the secret
scanner (see below), installs the office,
adds the background service, adds `parks-update` and `parks-open` to your shell (`~/.zshrc` or `~/.bashrc`),
and connects Claude Code.

**The secret scanner (gitleaks).** Before each commit, a quick check looks for keys and passwords in what you are
about to commit and stops the commit if it finds one. It needs gitleaks, so the setup installs it, without
`sudo`: on Linux and WSL it downloads the same gitleaks version 8 that GitHub's checks use into `~/.local/bin`, and
installs it only if the download matches the checksum the gitleaks project publishes. On a Mac it uses Homebrew
(or the same download without Homebrew). A gitleaks you already have is left alone. The commit check finds it in
`~/.local/bin` even if that folder isn't on your `PATH`; if you want to run `gitleaks` yourself, the report
gives you the one line to add. If the install fails, the setup carries on and lists it under "Needs you":
GitHub still scans every push.

**Safe to run again.** Every step checks first and does only what is missing. On a finished computer it changes
nothing and asks nothing.

**You only paste keys.** It asks only for settings this computer doesn't have yet, at a hidden prompt: nothing
shows while you paste, and nothing lands in your shell history or a log. In most Linux terminals, paste with
**Ctrl+Shift+V** or a right-click (Ctrl+V doesn't paste there; if you press it, the setup says nothing was pasted
and asks again). Press Enter to skip an optional one:

| It asks for                    | What it is and what it's for                                                                                                                                          | If you skip it                                                     |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Relay address                  | Where your relay runs (`https://…workers.dev`). Cloud sessions and your other computers leave activity notes there.                                                   | The office works on its own; it doesn't ask for the two keys below |
| Read key                       | The relay's `READ_KEY`. Lets this office read those notes, so you see cloud work and your other computers.                                                            | The Cloud crew stays empty here                                    |
| Computer key                   | The relay's `COMPUTER_KEY`. Lets this computer send its own activity to the relay, so your other computers show it too. On the first computer, type `new` to make it. | This computer's work shows only on this computer                   |
| Fun-budget key                 | An Anthropic API key (`sk-ant-…`) from any workspace in your Claude Console that has a monthly spend limit. Pays for the agents' café chat lines.                     | The agents stay quiet at the café; everything else works           |
| Computer name, such as Home-PC | The name your other offices show for this computer. Enter keeps the suggested one.                                                                                    | —                                                                  |

Before each question it shows the same explanation, plus where to find the key: the relay address and both relay
keys are in your password manager, or in `office.env` on a computer that already has them. A setting this computer
already has is not asked again; it shows, for example, "Read key: saved, nothing to do".

**The fun-budget key is not your Claude Max sign-in.** It is a separate API key with its own bill and monthly
limit (see [The fun budget](#the-fun-budget-model-written-chat-off-by-default) below). Put it on **one** computer only and skip it on the others: each office
keeps its own daily budget, so two computers with the key would spend twice as much.

A key you skipped isn't asked again on that computer. To be asked again, run it with `--ask-skipped` (inside the
project: `bash scripts/setup.sh --ask-skipped`). The office key is made on the computer, never pasted, and
`office.env` ends up readable only by you.

It ends with your office's address and a short report: what it did just now, what was already set, what you
skipped and is still missing (with the command that adds it), and anything only you can do (for example, the Windows login task in step 5 of the WSL guide).

## First-time setup (by hand)

The one command above does all of this. To do it step by step instead, run these from your copy of this
repository, once:

```bash
gh auth login                      # once, so the updater can read releases
npm run office:update              # downloads and installs the latest release into ~/.parks-and-recs
npm run office:install-service     # shows the login item it will add, and asks before adding it
```

On a new computer, the first `office:update` installs the release and then says "The office is not set
up to run in the background on this computer yet". That is expected: `office:install-service` adds the
background service and starts it. Every computer runs its own office; see [A second computer](#a-second-computer)
to make them all show the same work.

After that, the office starts by itself when you log in, and restarts itself within a few seconds if it
ever crashes. Check it is running:

```bash
curl http://127.0.0.1:4317/health     # {"status":"ok"}
```

### Where things live

| Path                                | What it is                                                               |
| ----------------------------------- | ------------------------------------------------------------------------ |
| `~/.parks-and-recs/current`         | the version that is running (a link to one of `versions/`)               |
| `~/.parks-and-recs/data/office.db`  | the history of every activity note; updates never touch it               |
| `~/.parks-and-recs/office.env`      | the office's secret key and relay settings, readable only by you         |
| `~/.parks-and-recs/dashboard.env`   | the read-only dashboard key for widgets, readable only by you            |
| `~/.parks-and-recs/logs/office.log` | the office log on macOS (`journalctl --user -u parks-and-recs` on Linux) |

**Keep `office.env` out of the project folder.** The real file is the one in your home folder. If a copy ends up
inside the project (made by hand, say), git ignores it, the commit check refuses to commit it, and the setup tells
you. Move it with one command: `sh scripts/move-office-env.sh`. It makes the file private (mode 600), never
overwrites a file already in place, and never prints a value.

The office only listens on `127.0.0.1`, so nothing else on your Wi-Fi or the internet can reach it.

## Connect Claude Code

So your Claude Code sessions show up in the office, in every project:

```bash
npm run office:connect-claude      # shows the hooks it will add, backs up your settings, asks first
npm run office:disconnect-claude   # takes them out again; your own hooks stay
```

It then offers (and asks first) to link the team's helpers into `~/.claude/agents/`, so every project on this
computer can hand work to them. It never replaces a file you already have, and `office:disconnect-claude` removes
only those links.

The Spec writer, Builder, Reviewer and Release keeper each carry one line about commit messages and pull request
titles: use the project's own convention if it has one, otherwise the guide's Technical standards (Conventional
Commits), and report each difference to you instead of rewriting the project's way. An office update carries that line
through the links to every local project. Cloud threads do not see the links, so they follow it only through the rules
block in their own project.

### Standing rules in your personal instructions (optional)

`office:connect-claude` also offers, and asks first, to add a short block to `~/.claude/CLAUDE.md` so that every
Claude session on this computer follows the same standing rules: start a thread with its role (title tag and the two lines, Generalist when unsure), run threads on the owner's default model, subscribe to a pull
request's check and review activity after opening it instead of polling, report only when checks have passed on the
current head and it merges cleanly, re-check at once when told a pull request is green, and never ask you to check
status, and follow the guide's Technical standards for commit messages and pull request titles. For a project that has a build step, they also have a Reviewer check each build before you hear about it
and a QA tester check main before each release. They also carry five lean token habits (see
[Lean token use](lean-token-use.md)). The block sits between two marker lines
(`<!-- parks-and-recs:start ... -->` and `<!-- parks-and-recs:end -->`), never touches your other lines, is added only once however often you run the
command, keeps a backup of your file (the first backup is never overwritten), and `office:disconnect-claude` removes exactly
that block. When the rules change, `parks-update` brings a block that is already there up to date in place (with a backup); it never adds one where you
have none, and leaves a damaged block alone.

**Claude threads that run in the cloud do not read this file.** For a cloud project, paste the same rules into that
project's own instructions (see [Working with Parks & Recs](working-with-parks-and-recs.md), which also tells any
project how to adopt the rules without overwriting its own).
On Windows, the desktop app's own settings folder is separate from Ubuntu's; the block is written only to the
Ubuntu computer's file until the app is confirmed to read a file of its own.

Every thread you run at once shows on its own teammate, chosen by the role the thread names at the start of its
title (`Builder: ...`, `Reviewer: ...`), in any project, with or without a repository. See
[Seating threads](thread-seating.md). The only thing the office learns about a branch is one word, for the stage of
a feature.

This adds background hooks to `~/.claude/settings.json`. For each moment (a session starts, a tool
starts, Claude asks for approval, and so on) they send the office only the moment, the tool's name, the
project folder's name and the session id. The one exception: if a thread's first message starts with a `Role:` and
a `Feature:` line ([Seating threads](thread-seating.md)), only the matched role and feature name are sent, never
the rest of the message. Prompts, commands, file contents, replies and paths never leave Claude Code. The hooks give up after half a second, print nothing, and never answer an approval for you
(unless you switch on answering from the office, below).

Your main sessions show as **Sam, the Generalist**. Work by a helper on the team roster (such as Priya, the
Reviewer) shows on that helper. Agents' names live in `team/roster.yaml` (see `team/README.md`).

### Every project joins the office on its own: what to do once

The connect command writes to your personal Claude settings, which every project on that computer reads, so
**a new project or a new chat needs no step of its own**. What you do once:

1. On each computer: run `npm run office:connect-claude` (and answer `y`). Run it again later and it changes nothing.
2. In each cloud environment you use: paste the signed setup line once (see [Cloud crew](cloud-crew.md)).
3. In the **Connections** card of the Control tower: name your cloud environments once, so the office can tell you
   when one goes quiet (after 3 days).
4. Optional: say yes to the standing rules block above.

The **Connections** card then says in plain words what the office is hearing from: this computer and each Claude
app on it, the projects on this computer whose session folders show recent use but that never reported, and each
cloud environment. Every row that is not connected has a short fix with a Copy button. The card never counts as
something that needs you, and it never raises the lantern, the tab count or the sound.

To spot a project that never reported, the office lists the computer's own Claude session folders and reads **only
their names and the time each was last used**. It never opens a session file, and nothing from it leaves the
computer. For a project whose own settings switch every hook off, it reads that one setting and nothing else, and it
never overrides it.

What cannot be automated:

- There is no Claude **account** setting for hooks. "Once" means once per computer and once per cloud environment.
- A cloud environment that was never named and never reported cannot be seen by the office. Name it in the card.
- Cloud project threads do not read your personal instructions file: paste the standing rules into each cloud
  project (the card copies them for you, one project at a time).
- Whether the Windows desktop app reads Ubuntu's settings is not known for every computer. With no Windows
  settings folder found, the card says "Not connected yet" and gives no command; start a thread in the app, and if it
  shows in the office within a minute, nothing more is needed.

### Connect OpenAI Codex (optional)

If you also use Codex, your Codex sessions can show up too, as **Remy**, at a desk in the new-hires
area, with a small **Codex** chip on the name tag:

```bash
npm run office:connect-codex      # shows the hooks it will add to ~/.codex/hooks.json, backs it up, asks first
npm run office:disconnect-codex   # puts the file back exactly as it was
```

Then trust the new hooks once: start Codex, type `/hooks` and trust the `parks-and-recs-reporter` hooks (in
the Codex app: **Review hooks**). Codex skips hooks you have not trusted, so Remy stays idle until you do.

The same privacy rules apply as for Claude Code: the office gets only the moment, the tool's name, the model
Codex reports, the project folder's name and the session id. Never your prompts, Codex's replies, code,
commands, file paths or keys, and the office never asks for an OpenAI key. Codex and Claude Code connect
separately, so you can have either or both.

- **The model rule.** Your "everyone on Sonnet 5.5" rule is for the Claude team. Remy's card shows the model
  Codex reported (a GPT model) as a plain fact, and it never shows up in Needs you.
- **Where Codex runs.** Codex in Ubuntu (WSL, next to the office) and the Codex in the **Windows ChatGPT/Codex
  desktop app** both work. On Windows, `office:connect-codex` finds the app's hooks file
  (`%USERPROFILE%\.codex\hooks.json`) and asks about it separately. Its hooks run a small `wsl.exe` command that
  hands each moment to the same reporter in Ubuntu, so nothing is opened to the internet. Trust them once in the
  app: **Review hooks** (or Settings > Hooks). Remy's card says where each session runs: the desktop app or the
  terminal.
- **Plain ChatGPT chats** (desktop or phone) can't show in the office: OpenAI sends no signal when you chat.
- **Helpers.** Helpers that Codex starts show on Remy, because they are not on the roster.

### Connect Google Antigravity (optional)

If you use Google Antigravity, your Antigravity sessions can share the existing team roster by role (with extra
teammates hired automatically when multiple Antigravity sessions use the same role in parallel) and show an
**Antigravity** badge:

```bash
npm run office:connect-antigravity      # installs the parks-and-recs plugin into ~/.gemini/config/plugins/parks-and-recs/
npm run office:disconnect-antigravity   # removes the plugin cleanly
```

On Windows with WSL, `office:connect-antigravity` also finds the Windows plugin folder
(`%USERPROFILE%\.gemini\config\plugins\parks-and-recs\`) and asks separately before writing it. Its hooks pass
events through `wsl.exe` to the same local reporter in Ubuntu.

After connecting, open Antigravity **Customizations / Plugins** and toggle the `parks-and-recs` plugin on if
it is disabled. The CLI never edits your personal `~/.gemini/config/config.json`.

- **Same privacy rules.** Only the moment, tool name, model name, project folder name, session id, and (when a
  prompt starts with `Role:` / `Feature:` / `Project:` / `Agent:`) that matched tag are sent. Your prompts,
  replies, code, commands, file paths, and tool arguments never leave Antigravity.
- **The model rule.** The "everyone on Sonnet 5.5" rule is for the Claude team. While a teammate's active
  session runs in Antigravity, its card shows **Runs in: Antigravity** and its reported model as a plain fact,
  never in Needs you.
- **Known hook gaps.** Antigravity does not currently fire permission-dialog (`PermissionRequest`) or
  session-end (`SessionEnd`) hooks, so `ask_question` moves a teammate into Needs you while normal approval
  popups and abrupt window closes rely on the office's normal idle/turn timeouts.

### Answer approvals from the office (off by default)

Normally an agent that needs your OK waits in Claude Code, and the office only points there. To press
**Approve** or **Deny** in the office instead, paste this on that computer:

```bash
F=~/.parks-and-recs/office.env
( umask 077; grep -v '^OFFICE_ANSWERS=' "$F" > "$F.new"; echo 'OFFICE_ANSWERS=on' >> "$F.new" ) && mv "$F.new" "$F"
cd ~/dev/parks-and-recs && npm run office:connect-claude && npm run office:restart
```

It sets `OFFICE_ANSWERS=on` in `~/.parks-and-recs/office.env` (replacing any older line, so it's never there
twice), then `office:connect-claude` adds one more hook, which waits (up to about 10 minutes) for your answer
each time Claude Code asks for approval, and the restart makes the office read the setting. While a question
is open, **Needs you** shows what the agent wants to do, for example the command `npm test` or the file it
wants to change, with **Approve** and **Deny**. Deny asks once more ("Deny Leo running this command?") so a slip
of the mouse does not stop work. You can still answer in Claude Code; whichever comes first counts.

What to know before switching it on:

- **It fails closed.** If the office is not running, the key is wrong, nobody answers in time, or anything looks
  odd, the hook gives no answer and Claude Code asks you in the terminal as usual. The office never approves
  anything on its own.
- **The command text is shown, only here.** It is cut to 300 characters, anything that looks like a key or
  password is replaced with "hidden: looks like a secret", and it is kept in memory only while the question is
  open. It is never saved in the office's history, never sent to the Cloud crew relay and never sent anywhere
  else. The office's log notes only which agent it was and whether you approved or denied.
- **The accepted risk.** Anything that runs as you on this computer and can read `office.env` could open the
  office page and answer for you. That is the same reach as typing in your own terminal, which is why it is
  off by default and set per computer.

To switch it off, paste this:

```bash
F=~/.parks-and-recs/office.env
( umask 077; grep -v '^OFFICE_ANSWERS=' "$F" > "$F.new" ) && mv "$F.new" "$F"
cd ~/dev/parks-and-recs && npm run office:connect-claude && npm run office:restart
```

### The fun budget: model-written chat (off by default)

Office life costs nothing: who goes for coffee, who plays ping-pong and who clocks out all come from code, and
the chat logs them as quiet lines such as "Iris went to the café". The office holds no written lines, so
without a budget the agents say nothing. If you want them to talk, give the office its own small budget for a
Claude model (Haiku, the smallest and cheapest). With it, agents who meet at a spot chat, an agent can invite
a teammate over ("Leo, ping-pong?", paid by the one inviting), each agent writes one short thought in the
evening, and Monday's Agent of the Week says thank you. Every line an agent says is written this way, knows the
time of day on your computer, and is marked **fun tokens** in the chat.

This uses a separate API key, not your Claude subscription, so it gets its own bill and its own limit:

1. In the [Claude Console](https://platform.claude.com), create a workspace for the office, for example one called `Office fun` (see
   [Workspaces](https://platform.claude.com/docs/en/manage-claude/workspaces) if the menus have moved).
2. In that workspace, set a **monthly spend limit** you are happy with (a few dollars is plenty). The limit is
   the real safety net: even if something went wrong, Anthropic stops the key at that amount.
3. Still in that workspace, create an **API key**. Paste it straight into the setup in the next step; do not
   paste it in chat, email or a ticket.
4. On the ONE computer that should pay for chat, run the setup command and paste the key when it asks for the
   **fun-budget key** (nothing shows while you paste; press Enter after). Press Enter to skip the other
   questions.

   ```bash
   cd ~/dev/parks-and-recs && bash scripts/setup.sh --ask-skipped
   ```

5. It saves the key to `~/.parks-and-recs/office.env`, readable only by you, and restarts the office. The
   office's log says "The fun budget is on."

The office keeps its own count as well, so it stops long before the Console limit would matter:

- **Fun wallet:** up to 10k tokens per agent per day, for café chat.
- **Growth pool:** 5k tokens a day shared by the team, for evening thoughts and the Monday thank-you.
- **Agent of the Week:** the teammate who really worked the most last week (time spent working, turns that used
  tools, and work tokens, each as a share of the team's week) gets a ★ and a one-time 2k bonus, which it can
  spend on more café chat once its own wallet runs out. If one teammate did nearly all the work, or fewer than
  two teammates had a full week, nobody gets a star and the chat says so. Choosing costs 0 tokens.

When a wallet or the pool runs out, those agents simply stay quiet until the next day (days
follow your computer's clock). The new **Tokens** tab shows each wallet, the pool and the star, and each
agent's card shows its wallet and "Today's thought".

What the model sees: only office facts, such as names, roles, moods, the spot ("café"), the time of day and how
many tasks someone finished. Never your code, files, commands, prompts or approvals. The key stays in
`office.env` on your computer; the office page never receives it.

To switch it off, paste this. Without a key the office never calls a model.

```bash
F=~/.parks-and-recs/office.env
( umask 077; grep -v '^ANTHROPIC_API_KEY=' "$F" > "$F.new" ) && mv "$F.new" "$F"
cd ~/dev/parks-and-recs && npm run office:restart
```

### A widget on your desktop: the dashboard key

A desktop widget can show your team without opening the office window. It reads a short summary from
`http://127.0.0.1:4317/dashboard`: each agent's state and project, each teammate's name, how many approvals are
waiting and, when the fun budget is on, today's token numbers. Nothing else: no prompts, code, files, topics,
session names, computer names or keys.

The widget needs the dashboard key, not the office key. The office makes it on first start, in
`~/.parks-and-recs/dashboard.env` (the value after `OFFICE_TOKEN=`). The widget sends it as
`Authorization: Bearer <key>`. This key can only read that summary: it cannot send notes, answer approvals or open
the office window. The office key, in turn, does not open the dashboard.

To get a new dashboard key (say a widget leaked it), delete the file and restart; your office key does not change:

```bash
rm ~/.parks-and-recs/dashboard.env && npm run office:restart
```

## Open the office

```bash
npm run office:open
```

It prints a private link like `http://localhost:4317/#key=…`. Open it in your browser once. The page keeps
the key in that browser and removes it from the address bar, so next time the plain address
`http://localhost:4317` is enough. The link holds your office's key: do not share it or paste it in chat.
If a browser ever shows "This window needs your office's private link", run the command again.

The page loads nothing from the internet and talks only to the office on your computer.

### What you will see

- **The team at work.** Working agents sit at their desks. An agent waiting for your OK raises a hand inside
  an orange ring, and shows in **Needs you** at once.
- **Office life.** Free agents get up after a while and go to the café, the sofa corner, the game corner (where
  ping-pong takes two) or out of the front door to the lakeside park. The moment one starts working, it walks
  straight back to its desk. Scheduled agents walk in and out through the front door. Pixel the dog and
  Mochi the cat nap and wander, and sometimes follow you.
- **Lunch.** Agents get hungry as the day goes on, and faster from 12:00 to 1:30 PM on your computer's clock.
  Around noon they gather at the picnic table in the park, with a sandwich, ramen or sushi in a bubble over
  their heads. The café also gives them a small snack.
- **Feelings.** Each face shows how the agent feels: worried while waiting for you, focused while working,
  proud after replying, then tired, hungry or bored when that bar is low, and happy otherwise (always happy at
  ping-pong and lunch). The card says it in words too, for example "Feeling: Tired".
- **Personal space.** People and pets step around each other instead of walking through. With no room to step
  aside, someone waits a moment (never more than 3 seconds) and then carries on.
- **Each agent's card** says where they are ("At the lunch table") and shows their energy, coffee, hunger, fun
  and company.
- **For you.** When an agent finishes answering you, it shows "Replied" in teal and appears under **For you**
  (separate from Needs you, which is only for agents that are stuck until you act). Press **Got it** to put it
  away in this browser, or simply write to that session again.
- **Where the work comes from.** An agent's card says which session it is (the name you gave it, for
  example with `/rename`), where it runs ("In your terminal", "In the desktop app", "In the cloud",
  "Through Remote Control"), how long the session has been going and the model it started on ("Started on
  Opus 5"). Any Claude Code session that is not one of the named agents shows as the **Generalist**, so this
  is how you tell an unexpected "Thinking" apart. "Not reported" means Claude Code did not say.
- **How each agent runs (the harness).** Each name tag has a small badge: a laptop (runs on your computer), a
  clock (runs on a schedule), linked rings ("Helper of Generalist") or a cloud, plus an icon for the kind of
  tool in use (magnifier, pencil, command prompt, globe). Each desk has a small traffic light: green while
  working, amber while waiting for you, dark otherwise. A padlock sits on the screen while an agent waits at a
  gate, and Needs you says what it wants ("wants to run a command", never the command). A dotted line joins a
  helper to the agent that started it. The card's **How it runs** section and the **Control tower** tab show
  where each agent runs, its model, permission mode, the tools it can use (green), what needs your OK
  (amber), what it can't use (red) and when the office last heard from it ("Quiet" after an hour). These come
  from `team/roster.yaml`, the definitions in `team/agents/` (only their `tools` and `model` lines) and the
  activity notes. A fact the office does not have says "Unknown".
- **Cloud work.** Once the relay is set up (see `docs/cloud-crew.md`), work from a Claude session in the cloud,
  such as a thread you started from your phone, shows on the teammate who did it, at their own desk: a
  thread's main session is Sam. An "In the cloud" chip on the name tag and in Team says where it runs. It
  stops counting after 30 quiet minutes.
- **Work tokens and the plan meter.** Each agent's work tokens today (name tag, Team, card, Board and the
  Tokens tab), counted from Claude Code's own session log, numbers only. With the office's status line on,
  the Tokens tab also shows your plan's 5-hour and weekly limits. See [Work tokens](work-tokens.md).
- **What it is thinking about (off by default).** To see the first words of your prompt on the card, paste
  this. Only the first 60 characters are sent, anything that looks like a key or password is dropped, and the
  topic is never saved in the office's history.

  ```bash
  F=~/.parks-and-recs/office.env
  ( umask 077; grep -v '^OFFICE_SHARE_TOPIC=' "$F" > "$F.new"; echo 'OFFICE_SHARE_TOPIC=1' >> "$F.new" ) && mv "$F.new" "$F"
  cd ~/dev/parks-and-recs && npm run office:restart
  ```

  To switch it off again, paste the same block with the second line changed to
  `( umask 077; grep -v '^OFFICE_SHARE_TOPIC=' "$F" > "$F.new" ) && mv "$F.new" "$F"`.

- **You.** Click **You** at the top of the team list to choose your look (hair, skin, shirt, accessory) and to
  walk somewhere with **Walk to**. You can also click the floor to walk there; dragging only turns the camera.
  Your look is remembered in this browser.
- **Calm mode.** With reduced motion turned on in your computer's settings, people appear where they are going
  without walking, and the pets stay asleep.

Office life runs only in your browser: it uses no tokens and sends nothing anywhere. Two browsers may show
agents in different spots; status, Needs you and the Board are always the same.

## Run it by hand (for development)

```bash
npm run build          # builds the office page into apps/web/dist (releases already include it)
npm run office:start
```

Uses the same settings and the same history as the background service, so stop the service first, or set
`OFFICE_HOME` to a test folder.

## Restart after changing a setting

The office reads `~/.parks-and-recs/office.env` only when it starts. After you add or change a line there,
restart it:

```bash
npm run office:restart
```

It restarts the background office, checks it is healthy and says "The office is running again". `office:update`
restarts only when there is a new release, so it doesn't pick up a changed setting. When it finds nothing new it
reminds you: "Changed office.env? Run npm run office:restart."

## Update to the latest release

```bash
git pull        # brings your copy's commands up to date, so new ones such as office:open exist
npm ci          # installs the libraries those commands need
npm run office:update
```

Why both? `office:update` installs the new office (the part that runs in the background) into
`~/.parks-and-recs`. The `npm run` commands themselves come from your copy of the project, so that copy
needs `git pull` too. If npm says "Missing script", your copy is behind: run the first two lines again.

If `npm ci` stops with an "EBADENGINE" message, this computer's npm is older than the project needs (12.2.3 or
later 12.x). Nothing was installed. Run `npx -y npm@12.2.3 ci` instead, and never update npm globally.

If `git pull` says "Your local changes to the following files would be overwritten by merge" and names
`package.json` or `package-lock.json`, you did nothing wrong. Something on your computer rewrote that file,
usually only its line endings (Windows and Linux end lines differently), so `git diff` may even show nothing.
Since version 0.5 the project tells git to always use Linux line endings, so this should not come back.
To get unstuck, put the files back and update as usual:

```bash
git checkout -- package.json package-lock.json
git pull && npm ci
```

Once, after that pull, refresh your copy so every file gets the right line endings. It only throws away
changes to the project's own files, which you never make (your office's history lives in `~/.parks-and-recs`):

```bash
git rm -r --cached -q . && git reset --hard -q
```

### One command for every update

[The setup command](#set-up-a-computer-with-one-command) adds `parks-update` and `parks-open` for you, and it
replaces an older `parks-update` in place (your other shell lines are never touched). If your `parks-update` stops
at `git pull` ("no tracking information", or a branch that is not `main`), it is the older command. Run this once,
in Ubuntu on Windows or in your terminal on a Mac:

```bash
cd ~/dev/parks-and-recs && git switch main && git pull && npm run office:setup
```

Then open a new terminal. Change `~/dev/parks-and-recs` if your copy lives somewhere else. After each release, type
`parks-update`, then reload the office tab (Ctrl+Shift+R, or Cmd+Shift+R on a Mac).

**It works from whatever branch the folder was left on.** `parks-update` first brings your project folder to the
latest `main`, and it never discards, resets, deletes or hides anything of yours:

- On `main`: it catches up.
- On another branch with nothing unsaved: it moves to `main`, catches up, and says which branch it left. The
  branch is still there, and it tells you if that branch has changes GitHub does not have.
- With unsaved changes, or a `main` that has changes GitHub does not have: your folder is left exactly as it is.
  The update runs from a separate clean copy of `main` that the office keeps in `~/.parks-and-recs/main-copy`,
  and one message tells you the one command to look at your folder (`git status`, or `git log origin/main..main`).
- If GitHub cannot be reached, nothing is changed and it says so.

The short command in your shell only fetches the update steps from GitHub's `main` each time, so changes to how
updating works arrive with the project and never need another shell change. It ends by restarting the office. If
another office already holds the port (for example one you started from your project folder), the last line says
which one answered and the command that frees the port, and it says the new version is not running yet. It never
stops that other office itself.

`parks-update` does the whole round, so you don't deploy or publish anything by hand. After it updates the
office it also:

1. **Puts the relay online** with the project's own wrangler, only when the relay's files changed since this
   computer last did it. If Cloudflare isn't signed in it says so in one line (run `cd apps/relay && npx wrangler login`
   once, then `npm run office:sync-cloud`).
2. **Publishes the cloud reporter**, only when it changed, with a signed note (see
   [the cloud crew guide](cloud-crew.md)). Your cloud setup line does not change when the reporter does, so it says
   "Your cloud setup line is unchanged" and you paste nothing. It tells you to paste only the first time, or if your
   relay address or signing key changed.
3. **Restarts the office** when the update itself didn't (an update that installed a new version already
   restarted it), so a changed `office.env` takes effect.

The relay and reporter steps are skipped, with one line saying why, when this folder isn't on `main` or has unsaved
changes in the relay or reporter files, so old code is never put online. They never stop the update. You don't
need a new release for this: it runs from the project folder, so it works as soon as `parks-update` has pulled it.
`npm run office:sync-cloud` runs just the relay and reporter steps.

### Updates by themselves (optional, off until you turn it on)

The office checks for waiting updates when it starts and a few times a day, using no tokens. With nothing turned
on it only reports what is waiting, writing it to `~/.parks-and-recs/update-status.json` (the screens for it come
separately). Run `npm run office:check-updates` to check right now.

To let this computer apply updates itself, run `npm run office:auto-update on` (and `off` to stop). It then, by
itself: brings in merged changes (fast-forward only), installs the project's packages, puts the relay and cloud
reporter online (only from a clean `main`, and only while Cloudflare is signed in), and switches to a new release
at a quiet moment (no agent has worked for five minutes, and never while an approval is waiting for you). It never
publishes a release, never touches a folder that is not a clean `main`, and never changes your Cloudflare plan or
settings. A step that fails is retried after 1 and 5 minutes, then stopped and shown as the one thing left. What
it did is kept for 30 days in `~/.parks-and-recs/update-history.json`, in fixed phrases that hold no key or
account detail. `npm run office:check-updates -- --restart-now` lets a waiting restart go ahead.

The last line of `parks-update` (and of `npm run office:restart` and `npm run office:rollback`) is your office's
address, such as "Your office: http://localhost:4317/. New browser? Run parks-open." In a browser that has
opened the office before, that address is all you need.

### Lost the link? `parks-open`

A browser that has never opened the office needs the private link once, because it carries the office's key.
Add a second short command the same way (use `~/.zshrc` on a computer with zsh):

```bash
echo 'parks-open() { cd ~/dev/parks-and-recs && npm run --silent office:open; }' >> ~/.bashrc && source ~/.bashrc
```

Type `parks-open` and click the link it prints. The link holds your key, so open it yourself and never paste it
in a chat, an issue or a pull request. That is also why update, restart and rollback print only the plain
address.

Use `npm ci` rather than `npm install`: it installs exactly what the project lists and never changes
the file. The project needs npm 12; an older npm stops with "Unsupported engine". You don't need to update
your npm (which can need `sudo`): `npx -y npm@12.2.3 ci` borrows the right npm for that one run, and
`parks-update` and the setup command already do that.

If your git settings send the hooks of all your projects to one personal folder (`core.hooksPath`), the
install says "this project keeps its own" hooks in its own `.git/hooks`. That is expected: your git settings
and your other projects are not changed, and inside this project its own checks run instead.

What happens, step by step:

1. Asks GitHub (with your own `gh` login) for the latest release.
2. Downloads the package and its checksum, and checks they match. If they do not, it stops and installs nothing.
3. Unpacks it next to the version you are running, in `~/.parks-and-recs/versions/<version>/`.
4. Switches `~/.parks-and-recs/current` to the new version and restarts the office.
5. Waits up to 30 seconds for the office to answer at `http://127.0.0.1:4317/health`.
   - Healthy: keeps the new version and the one before it, and deletes older ones.
   - Not healthy: switches back to the previous version automatically.

Your data (the event history and settings) lives outside the version folders, so updates never touch it.

If the update says **"GitHub's hourly limit for your login is used up"**, nothing was changed. GitHub limits how
many requests one login can make per hour, and other tools on the same login count too. Run the update again
after the time it gives.

## Forks, clones and new computers

The project is public, so there are three ways to end up with an office:

- **You forked it on GitHub.** Use your own GitHub name in the setup line. The office updates from the releases
  of your fork. A new fork has no releases yet, so `npm run office:update` says so and offers the original
  project's releases instead; accept with `npm run office:follow-original`, or publish your own release.
- **You cloned the original.** Nothing to change: the office updates from the original project's releases.
- **A new computer of your own.** Run the same setup line. To share with your other computers it asks for the relay
  office code from your first computer (see [Join with the office code](#join-with-the-office-code)); press
  Enter to start on its own.

To update from a different project than your copy came from, add `OFFICE_UPDATE_REPO=<owner>/<name>` to
`~/.parks-and-recs/office.env`. It wins over everything else. To set up from a specific project in one go, run
the setup with `PARKS_REPO=<owner>/<name>` in front.

## A second computer

Each computer runs its own office on `127.0.0.1`. To make every office show the same work (the same Needs you,
For you, Board and Control tower), they share through your relay.

**Quickest:** run [the one command](#set-up-a-computer-with-one-command) on the new computer and paste your
[office code](#join-with-the-office-code) when it asks. That's all. By hand instead:

1. Do the [first-time setup](#first-time-setup-by-hand) on the new computer.
2. Follow [Share between your computers](cloud-crew.md#share-between-your-computers) on **each** computer. Its
   setup command saves the three values to `office.env` and restarts the office.
3. The log says `Sharing with your other computers as "Home-PC"`,
   using the computer's own name.

Cards then say "Runs on Home-PC" or "Runs on Laptop". The relay is optional: without it, each office simply shows
its own computer's work.

### Join with the office code

Your office makes one **office code**. A new computer pastes it during setup and joins your office, with no relay
address or keys to copy by hand.

- **Find it.** Open the Control tower and look for the **Office code** card. The code is hidden as dots. **Show**
  reveals it for 30 seconds, then hides it again. **Copy** works while it is hidden and leaves the code on your
  clipboard until you copy something else. A phone shows the card without Show or Copy.
- **Join.** On the new computer, run [the one command](#set-up-a-computer-with-one-command). When it asks for the
  office code, paste it (nothing shows as you paste). Press Enter instead to start an office of its own.
- **Approve.** By default the new computer waits until you approve it: a **Join requests** row appears in
  Needs you with Approve and Refuse. The name comes from that computer and is not checked, so approve only if you
  just started setup on a computer of yours, or one you invited. The new computer finishes joining the next time
  you run setup there, or at once if it is still waiting. A request that nobody answers lapses after 24 hours.
- **The switch.** "Ask me before a computer joins" is on by default. Off, anyone who has the code joins at once,
  so keep it private. A quiet line on the card names the computers that joined without asking.
- **A wrong code.** It does nothing. A code only reaches the relay's address; it never carries your working keys,
  and a request cannot read your work.
- **Replace it.** If the code might have leaked, press **Make a new code** (the old one stops working), or run
  `npm run office:code -- new`. **Change the keys** also gives every computer new working keys, so each one
  joins again with the new code. Both need Cloudflare signed in on that computer; if it is not, the card shows the
  terminal command to run. `npm run office:code` never prints the code.

The code is a secret: it is never shown in the log, the chat, the shared notes or a pull request.

## Go back to the previous version

```bash
npm run office:rollback
```

## What you need

- Node 22 (22.22.2 or newer) with npm 12, and the GitHub CLI (`gh auth login` once).
- gitleaks 8 for the secret check before each commit (the setup installs it; without it the commit check skips
  that part and GitHub still runs it).
- Settings you can change with environment variables: `OFFICE_HOME` (default `~/.parks-and-recs`) and
  `OFFICE_PORT` (default `4317`).

## Remove the background service

```bash
npm run office:uninstall-service
```

This removes the login item only. Your history and key stay in `~/.parks-and-recs` until you delete that
folder yourself.

## Publishing a release (owner)

On GitHub: Releases → Draft a new release → choose a tag such as `v0.1.0` → Generate release notes →
Publish. The Release workflow re-checks that code and attaches the package and its checksum.

The package is attached a few minutes after you publish. Until it is, `parks-update` says "The install file is still
being built, try again in a few minutes" and changes nothing. The office shows the same thing on the Release card
(Building, then Ready: run `parks-update`). Only if the files are still missing after 20 minutes does `parks-update`
tell you to re-run the Release workflow on GitHub. See [release-setup](release-setup.md#after-the-release-is-it-ready-to-install).
