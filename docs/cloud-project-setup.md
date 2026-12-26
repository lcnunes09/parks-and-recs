# Set up a cloud project for the office

This guide is for anyone who runs Claude **cloud projects** and wants their threads to show up correctly in a
Parks & Recs office: on the right teammate, with a role, and with their pull requests followed. It stands on its own:
you can hand it to another project's coordinator or Claude as it is.

Nothing here holds a key or a secret. Where a step needs one, it says where the office's owner keeps it.

What is checked in the code today is stated as fact. What could not be tested from here is listed in
[What is not verified](#what-is-not-verified).

## How it fits together

1. Each **cloud environment** (the settings a cloud thread runs in) is set up **once**: a few settings plus one
   signed setup line. After that, every project that uses the environment reports to the office.
2. Each **project** carries a short block of standing instructions (below), so every thread it starts names its
   role and feature, and reports pull requests the same way.
3. The **thread starter** (the coordinator, or whoever begins a thread) puts the role in the title and at the top of
   the instructions. A thread started straight from the owner's message has no instructions to write, so its title
   carries the role; when no role fits, the role is `Generalist`.

The office learns about a cloud thread through a small helper (the _reporter_) that the setup line installs in the
cloud computer. The reporter sends short status notes to the owner's own relay, and the owner's office collects
them. It sends only allow-listed facts such as the role, the feature name, what the teammate is doing and the
environment's name. It never sends message text.

## Part 1. Set up the cloud environment (once per environment)

The owner does this, because the keys live with them. Do it in the Claude app under the project's
**Environment** settings.

### 1.1 Environment settings

| Setting                         | Value                                                             | Why                                                                                                                            |
| ------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Allowed domains                 | the relay's host, e.g. `parks-and-recs-relay.<owner>.workers.dev` | Without it the cloud cannot reach the relay.                                                                                   |
| Environment variable            | `OFFICE_RELAY_URL=https://<the relay's address>`                  | Tells the reporter where to send notes while a thread runs.                                                                    |
| Environment variable            | `NODE_USE_ENV_PROXY=1`                                            | Makes the cloud's gateway add the secret below. Without it, every note is refused with `401 not allowed`.                      |
| Environment variable (optional) | `OFFICE_ENVIRONMENT=<short name>`                                 | Names the environment on each thread's card ("Claude's cloud · Default"). Plain letters, numbers, spaces and dashes, up to 24. |
| Network secret                  | on the relay's host, with the relay's **write key**               | The environment adds it to requests on the way out, so the key never shows inside a thread.                                    |

Where the owner finds the relay's address and keys: the address is in their Cloudflare account (the Worker named
`parks-and-recs-relay`) and in `~/.parks-and-recs/office.env` as `OFFICE_RELAY_URL`. The write key is the one they
made when they set the relay up, kept in their password manager. Cloudflare cannot show a secret again, so if it is
lost the owner makes a new one (see "Change the keys" in [the cloud crew guide](cloud-crew.md)). Never paste a key
into a project, a thread, a pull request or this guide.

Naming the environment is optional but worth it when you have more than one: pick a short name once, such as
`Default`. Without it the card just says "Claude's cloud".

Sessions already running keep their old settings. New threads pick up the change.

### 1.2 The signed setup line

The setup line is a one-line command the environment runs when it starts a cloud computer. It installs the reporter
for **every** project that uses the environment, with nothing checked out.

**Get it** on the owner's own computer, in the office folder:

```bash
npm run office:publish-reporter -- --show-line
```

- It builds the reporter, puts it on the owner's relay, signs a small note and prints the line. The first time, it
  also makes the signing key on that computer (`~/.parks-and-recs/reporter-signing.key`). The key is never sent or
  printed.
- The line holds only the relay's address and a **public** key. Both are safe to paste. It holds no secret.
- `--show-line` prints the line on request. See the note below: this option depends on a change that may not be
  merged yet.

**Paste it** into the environment's **Setup script**, replacing any older line. Paste it **once**. It does not
change when the reporter is updated; it changes only if the relay's address or the signing key changes.

Two things the line must satisfy:

- It must contain the relay's real address, never `$OFFICE_RELAY_URL`. An environment's variables are not there yet
  while its setup script runs, so a variable gives "No host part in the URL" and nothing installs.
- The relay must be deployed so it serves the signed note without a key (`cd apps/relay && npx wrangler deploy`;
  `parks-update` does this later). Setup runs before the environment adds the network secret, so a download that
  needs a key would be refused.

If anything fails (the relay is down, the signature or checksum is wrong), the line installs nothing, prints one
plain reason in the setup output and lets the thread start normally.

**Each environment needs it once.** If the owner has several cloud environments, repeat Part 1 for each.

**Updates.** After the owner updates the office (`parks-update`), the reporter is published again and cloud
computers refresh to it at the start of a session. The pasted line keeps working; there is nothing to paste again.

> **Heads-up on the command output.** Today the command prints the long line every time. A pending change (pull
> request 340, "quiet publish reporter") makes it print one plain status line and show the line only when a paste is
> really needed, or when asked with `--show-line`. Until that is merged, the command above still works, but
> `--show-line` is ignored and the line is printed anyway.

### 1.3 Check the environment works

1. Start a new cloud thread in a project that uses the environment, and ask it something small.
2. Within a few seconds the owner's office shows a teammate at a desk with a small **In the cloud** chip, and the
   card says "Claude's cloud · <environment name>".
3. In the thread, you can confirm the install: `~/.claude/settings.json` should list the office's hooks, and
   `grep curl ~/.claude/environment-manager/setup-script-output` shows the setup line's output.
4. The relay answers a health check: `curl <relay address>/health` returns `{"status":"ok"}`.

Not showing? See [Part 4](#part-4-checklist-and-fixes).

## Part 2. What goes in each project's instructions

The rules every project follows (roles at the top of a thread, following pull requests, review and QA, release
requests, command help, the technical standards for commits and pull request titles, the default model, and the guide version) live once, in the block at the top of
[Working with Parks & Recs](working-with-parks-and-recs.md#copy-this-into-your-projects-instructions). Commit that
block into the project's instructions; do not copy it anywhere else, so it cannot drift.

The role list is closed: `Spec writer`, `UX designer`, `Builder`, `Quick fix`, `Reviewer`, `QA tester`,
`Release keeper`, `Generalist`. A request that does not clearly belong to one role is a Generalist thread.

**Or carry one line instead of the block.** The guide's [one permanent line](working-with-parks-and-recs.md#the-one-permanent-line)
tells a thread to run the reporter's `rules` command and follow the owner's signed rules it prints, so rules changes
never need pasting again. The cloud setup places that line in the cloud computer's own instructions, and a thread
opens one small pull request (never merged by the thread) when a repository's instructions file lacks it. The office
signs and publishes the rules itself: at start, when the shared library address changes, and in every `parks-update`.
The one step that can stay manual: for a project with no repository, add the cloud setup line to its environment once;
only if cloud threads turn out not to read the placed line, paste the one line once.

Notes:

- The first two rules of the block are what the office reads to seat the thread (Part 3).
- The role list is closed. A word outside it is ignored, so "Developer:" or "PM:" would not seat a thread.

## Part 3. How the office reads a thread's role

When a thread starts, the reporter looks at the thread's **first message** (and its title, when the first message
carries it). It checks, in this order, and keeps the first role it finds:

1. **The two lines at the very start** of the first message: `Role: ...` then `Feature: ...`.
2. **A neighbouring `Role:` and `Feature:` pair anywhere** in the first 64,000 characters, in either order, even
   indented or quoted. Some tools wrap a thread's first message in a long block of background text, so the pair may
   sit far from the start. A lone `Role:` line that is not at the start is ignored: it needs its `Feature:` partner.
3. **The role tag at the start of a `Thread title: "..."` line**, when the first message states the thread's title,
   and the lines gave no role.

The reporter sends only the matched values: a role from the closed list and a feature that is a plain topic name.
The rest of the message never leaves the computer. The first role found is kept for the thread's life; a feature
named by the branch wins over the line.

The thread's **title** is read separately and from more places: the title the app passes with each note, then the
`Thread title:` line, then the name the thread's session log records. When none is found the row says "Needs fixing:
no title" in yellow. See [Seating threads](thread-seating.md).

**What this means for whoever starts threads:**

- Put `Role:` and `Feature:` as the first two lines of the thread's instructions, one under the other. Also start the
  title with the role tag. Do both: either alone can be missed.
- Do not rely on the title alone. A thread's title does not always reach the reporter; the title tag counts only
  when the first message itself states the title.
- If the first message is wrapped in background text, a clean pair of lines further down still works (rule 2),
  but the two lines at the very top are the dependable way.
- Use `Feature: none` when there is no feature.
- Add a line `Thread title: "<the title>"` so the office can show the thread's title. A thread started straight
  from the owner's message has no place for it; its title must begin with the role.
- Add a third line, `Project: <project name>`, under the other two when the project has no repository, so its threads
  show under that name instead of "Other work". The line may sit in any position of the group, but a lone `Project:`
  line is ignored. A thread started from the owner's message ends its title with the name in square brackets, for
  example `Builder: Fix export [Next game]`; the brackets are read only when no `Project:` line was found. A name uses
  letters, numbers, spaces and `. _ : -` and is at most 40 characters; anything else is dropped and the role still counts.

The role list and who each role seats are in [Seating threads](thread-seating.md).

## Part 4. Checklist and fixes

### Confirm a new project appears with a role

- [ ] The project's cloud environment has the five settings in 1.1 and the signed line in its Setup script.
- [ ] The project's instructions contain the Part 2 block.
- [ ] Start a thread. Its first two lines are `Role: ...` and `Feature: ...`, and its title starts with the role.
- [ ] Within a few seconds the owner's office shows the thread on the matching teammate, with the **In the cloud**
      chip and the environment's name.
- [ ] The role shown is the one you named. (The owner can also see the cloud work line at the bottom of Team:
      "Cloud work: on".)

### It shows "No role yet"

The office found no role. Work through these in order:

1. Were the lines at the very top of the first message, spelled `Role:` and `Feature:` with a colon? A role of the
   wrong spelling or outside the closed list is dropped.
2. Is the role one of the eight? Only those are accepted.
3. If the thread was started by a tool that puts the instructions inside a long wrapper, check that `Role:` and
   `Feature:` are on **neighbouring lines**. A lone `Role:` far from the start is ignored.
4. Was the thread started **before** the reporter was last updated? Running threads keep the old behaviour. Start a
   new thread. If the owner has not republished lately, they run `npm run office:publish-reporter` (cloud) and
   `parks-update` on each computer, then start a new thread.
5. A thread with neither lines nor a title tag stays "no role yet" today. A planned change (connect every project)
   would show it as a Generalist with a one-tap "choose a role", but it is not built yet.

### The project does not appear at all

1. Is the environment's setup line pasted, with the **real relay address** (not a variable)? Check in a cloud thread:
   `grep curl ~/.claude/environment-manager/setup-script-output`. "No host part in the URL" means a variable was
   used.
2. Setup output shows a `401`? The relay must be deployed so it serves the note without a key (1.2).
3. Is the relay's host in **Allowed domains**, and the **Network secret** on the same host? Are both
   `OFFICE_RELAY_URL` and `NODE_USE_ENV_PROXY=1` set?
4. Did the environment reuse an old saved setup? Editing the setup line's text forces a fresh build; then start a new
   thread. The reporter also refreshes itself at the start of a session.
5. Is the project using the environment you set up, not a different one? Each environment needs the line once.
6. Does the owner's office run? They restart with `npm run office:restart`, and the Team panel's last line says
   whether cloud work can reach the office. Other messages (for example "Read key refused") are explained in
   [the cloud crew guide](cloud-crew.md).
7. A project with a repository that carries its own committed Claude hooks is not the usual case; the signed line
   is what covers projects without one.

## What is not verified

- **Threads in other projects.** The reading of roles and the signed line are covered by tests in this repository.
  Nobody has yet confirmed the full path in a second, different
  cloud project with this exact guide.
- **Every cloud environment.** The office cannot see an environment that has never reported or never been named. A
  planned "connect every project" change would list expected environments; it is specified but not built.
- **The pending command change.** `--show-line` and the one-line status come from pull request 340, which was open
  when this was written.
- **Whether a cloud thread reads the placed line.** The setup writes the line into the cloud computer's own
  instructions file, but nobody has confirmed from a real cloud thread that it is loaded. Until it is confirmed, the
  one pasted line (or the repository's pull request) is the dependable way.
- **Keys and the relay.** This guide was written without access to any key or relay, so no live note was sent.
- **Wrapped first messages from tools other than Claude projects.** The wrapped-message reading was built for a
  project thread's known wrapper; another tool's wrapper may differ.

If something here disagrees with what you see, trust what you see and tell the owner, so this guide can be fixed.
