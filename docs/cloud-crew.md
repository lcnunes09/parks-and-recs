# Your relay: cloud sessions and your other computers

The relay does two jobs. Set up the first, and add the second when you want it:

- **Cloud work** (steps 1–6): see your cloud sessions in the office, at your team's own desks.
- **One office on all your computers** ([Share between your computers](#share-between-your-computers)): every
  computer's office shows the same work.

**Which part do you need?**

| You are…                                                 | Follow                                                            |
| -------------------------------------------------------- | ----------------------------------------------------------------- |
| Setting up the relay for the first time (no keys yet)    | [First-time setup](#first-time-setup), steps 1–6                  |
| Adding a computer, and you already have the relay's keys | [Add another computer](#add-another-computer): one command        |
| Adding a cloud environment, and the relay already exists | [Step 4](#4-let-cloud-sessions-post-to-the-relay) and step 5 only |

When you start a Claude session in the cloud, for example a thread from the Claude app on your phone, it
runs on Anthropic's computers and not on yours. Your office only listens on your own computer
(`127.0.0.1`). So cloud sessions can't reach it directly.

The **relay** fixes that. It's a small mailbox on Cloudflare's free plan:

1. A cloud session drops a short activity note in the relay. It needs the **write key** to do that.
2. Your office keeps a line open to the relay, and the relay says "there is news" the moment a note arrives, so
   the office reads it within about a second. If the line is down, it checks every few seconds instead. It needs
   the **read key** for both.
3. The office shows each note on the teammate who did the work, at their own desk. A cloud thread's main
   session is Sam (the Generalist); a helper from your roster is itself. Nobody new appears.

Nothing new listens on your computer. The notes follow the same rules as local ones: no prompts (apart from the
matched role and feature of a first message's two labelled lines), no code, no file names and no command text, and the relay keeps them for at most 24 hours.

You need:

- a free Cloudflare account,
- this repository on your computer (`~/dev/parks-and-recs`),
- about 15 minutes.

> Never paste a key into a chat, an issue or a pull request. Keys go only where this guide says.

## First-time setup

Do this once. Later computers and environments reuse the same relay and keys.

## 1. Put the relay on Cloudflare

In a terminal, inside the repository:

```bash
cd apps/relay
npx wrangler login        # opens Cloudflare in your browser; approve it there
npx wrangler deploy
```

The last lines show the relay's address, for example `https://parks-and-recs-relay.<your-name>.workers.dev`.
Keep it handy. Check that it answers:

```bash
curl https://parks-and-recs-relay.<your-name>.workers.dev/health
# {"status":"ok"}
```

**Why Cloudflare:** the free plan has no server to patch. One "Durable Object" keeps the notes in order.

**The line stays inside the free plan.** Asking every 5 seconds (the old way, still used when the line is down)
costs about 17,000 of the free 100,000 daily requests per office left open all day. The open line costs one request
to open, a safety check every 5 minutes (about 290 a day) and one check per burst of notes. The line is a
"hibernating" WebSocket: while nothing is happening the relay sleeps, so it adds no duration charge. The relay
only ever says "there is news up to number N". The notes themselves still come the usual way, with your read key,
and your computer still accepts no connections: your office opens the line, not the other way round.

**The free plan also counts rows read** (5 million a day). The relay used to look at every stored note each time it
added one or answered an ask, to tidy old ones away, so a full mailbox cost about 15,000 rows per request and
the day's allowance was gone within hours. It now tidies by note number and reads a handful of rows. If the day's
allowance ever runs out, the relay answers "unavailable, try in 15 minutes" until 00:00 UTC. The office keeps working
and waits longer after each failed try (30 seconds, then 1, 2, 5 and at most 10 minutes), so a relay that is
down is not asked over and over. Busy hours also cost fewer requests: an office waits one second to gather news
before asking, and sends its own notes every three seconds.

**After you update the relay once** (`npx wrangler deploy` in `apps/relay`), restart the office
(`npm run office:restart`) if it was running. The office's log then says "Listening to the relay for cloud news."
Until the relay is updated, the office doesn't mind: it simply keeps checking every few seconds, as before.

## 2. Make the two keys

Each key is a long random string, made on your computer. Run this twice and keep the two results apart:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Give them to the relay. Each command asks you to paste the value, and the key is never stored in a file:

```bash
npx wrangler secret put WRITE_KEY   # paste the first key
npx wrangler secret put READ_KEY    # paste the second key
```

**Why two keys:**

- The **write key** lives in your cloud environment. It can only add notes.
- The **read key** lives on your computer. It can only read notes.

So a leak of one key can't do the other key's job. A relay without keys refuses everyone.

## 3. Tell your office where the relay is

The setup command saves the relay's address and read key for you. Copy and paste this into a terminal (Ubuntu
on Windows, or Terminal on a Mac; bash and zsh both work):

```bash
cd ~/dev/parks-and-recs && bash scripts/setup.sh --ask-skipped
```

It asks only for what this computer doesn't have yet:

1. **Relay address:** paste `https://parks-and-recs-relay.<your-name>.workers.dev` and press Enter.
2. **Read key:** paste the second key and press Enter. Nothing shows while you paste; that's on purpose.
3. **Computer key** (lets this computer's own work show on your other computers) and **fun-budget key** (an
   Anthropic API key that pays for café chat, not your Claude Max sign-in): press Enter to skip them for now.

It writes them to `~/.parks-and-recs/office.env` (the same file that holds your office key) without
repeating a line that is already there, makes the file readable only by you, and restarts the office so it
reads them. `--ask-skipped` makes it ask again for a setting you skipped on an earlier run.

The office only uses an `https` address, and only a read key at least 43 characters long. If either is
missing or wrong, the office starts as usual without a Cloud crew.

## 4. Let cloud sessions post to the relay

Do this in the Claude app: open **Project settings → Environment** for the project, then add a cloud
environment or edit the one you use.

1. **Network access:** under **Allowed domains**, add your relay's host, for example
   `parks-and-recs-relay.<your-name>.workers.dev`. Keep **Allow package managers** ticked.
2. **Environment variables:** add these lines:

   ```text
   OFFICE_RELAY_URL=https://parks-and-recs-relay.<your-name>.workers.dev
   NODE_USE_ENV_PROXY=1
   OFFICE_ENVIRONMENT=Default
   ```

   The third line is optional: it names this environment on each cloud session's card ("Claude's cloud ·
   Default"), so you can tell environments apart. Use a short plain name (letters, numbers, spaces and dashes,
   up to 24), like a computer name. Without it the card just says "Claude's cloud".

   The second line matters. Node's built-in `fetch` skips the cloud's network gateway unless it's told to use
   it, and the gateway is what adds the write key (step 3). Without it, every note reaches the relay with no
   key and the relay answers `401 not allowed`.

3. Save the environment. Then open the gear beside it and add a **Network secret** for the relay's host,
   with the **first key** (the write key) as the value. The environment adds the key to requests to that
   host on the way out, so the key is never visible inside the session.

New cloud sessions on that environment use these settings. Sessions that are already running don't.

**Where a request came from.** A cloud session's card also shows **Started from** when Claude Code says how
the session began, for example "A Claude project". A start the office has no words for yet shows as its code
(like `remote_mobile`). The card can't show which phone or computer you typed on: Claude's cloud doesn't tell
the session that.

Full reference: <https://code.claude.com/docs/en/cloud-environments#network-access>.

## 5. Connect a repository

A cloud session only reads the settings committed in its repository, not the ones on your computer. So a
repository joins the Cloud crew by carrying the reporter's hooks in `.claude/settings.json`.

**This repository (parks-and-recs)** already does: `.claude/settings.json` runs the reporter on every
moment the office shows. Those hooks also run on your own computer, but there they do nothing (they carry
the cloud-only tag), so your computer's own reporter stays the only one sending and nothing shows twice.

In the cloud environment's **Setup script**, add these two lines:

```bash
if [ -f package-lock.json ]; then npx -y npm@12.2.3 ci; fi
if [ -f packages/hooks/src/cloud-hooks.ts ]; then node packages/hooks/src/cloud-hooks.ts; fi
```

- **The first line** installs the repository's packages, which the reporter needs. Without it every hook stops
  with `Cannot find package '@parks-and-recs/core'`.
- **The second line** is for **threads in a Claude project**. They open one folder above the repository, and
  Claude Code only reads a repository's hooks when a session opens inside it.

Each line checks for its file first, so the script doesn't fail in your other repositories when the
environment is shared by all of them (like **Default**).

The second line sets the reporter up in the folder above the repository too, keeping anything else that is there. A session
that opens inside the repository still reports only once: the extra hooks notice the repository's own hooks and
stay quiet. Like the first line, it does nothing in your other repositories.

**Other repositories, and every Claude project (one line for all of them, pasted once).** One setup line in the
**Default** environment covers every repository and project that uses it, with nothing checked out. It asks your
own relay for a small **signed note** that names the current reporter file, checks the note's signature with a
public key written in the line, checks the file against the checksum in the note, and sets up the hooks and the
team's helpers for the whole cloud computer (in its `~/.claude`, which every project there reads). If anything
fails (the relay is down, the signature or checksum is wrong), it installs nothing, prints one plain reason in the
setup output, and the session just works as normal.

**Why a signature.** The line holds only your relay's address and a public key, so it never changes when the
reporter does. A line that fetched "the latest file" with no check would let anyone who got into your Cloudflare
account run code in every cloud thread. With the signature they cannot: the private key is made on your computer
(`~/.parks-and-recs/reporter-signing.key`, readable only by you), is never sent, printed or committed, and a
relay without it can at worst serve an older genuine reporter.

1. On your computer, in the office folder: `npm run office:publish-reporter`. It builds the file, puts it on your
   relay (with the computer key already in `office.env`; the key is never printed), signs the note and prints the
   setup line. The first time, it makes the signing key and says so.
2. Paste that line into the environment's **Setup script**, in place of any older line. Paste it **once**; it
   does not change when the reporter changes. It only changes if your relay's address or your signing key changes,
   and then the update names it as the one thing left.
   **The line must contain your relay's address itself** (`https://parks-and-recs-relay.<your-name>.workers.dev`),
   never `$OFFICE_RELAY_URL`: an environment's variables are not there yet while its setup script runs. The
   address and the public key are not secrets, so they are fine in the line; the keys stay out of it.
3. Deploy the relay once so it serves the note and file without a key: `cd apps/relay && npx wrangler deploy`
   (`parks-update` does it for you from then on). A cloud computer's setup script runs before its environment adds
   the key to requests, so a download that needs a key answers 401 and nothing installs. Notes still need their keys.
   The command ends with one line: "Nothing to do" or "Nothing to paste" when the line did not change, or the
   one step needed (with the line) when it did. `--show-line` prints the line whenever you want it. Running it
   again with the same reporter changes nothing online.
4. When you update the office, `parks-update` does steps 1 and 3 for you. It says "Your cloud setup line is
   unchanged" when there is nothing to paste. `npm run office:sync-cloud` runs just those two steps (for example
   after `npx wrangler login`).

**Moving from the older line.** The older line (it has a 64-digit checksum in it) keeps working until you replace
it, because the relay still serves files by checksum. The first `parks-update` after this change tells you to paste
the new line one last time; after that you never paste again.

**Cloud environments keep their setup.** Claude may reuse a cloud environment's saved setup for a new thread, so
the installed reporter also looks for a newer signed one at the start of each session (a few seconds at most, never
blocking). It switches only to a genuine, newer, matching file, and from the next hook call on. Each cloud note then
carries one small number, the reporter's build, which is also how the office learns that you pasted the line.
The office cannot see the paste itself, so it keeps naming it as the one thing left until a cloud thread reports in.

**Second computer.** It must use the same signing key, or the line differs. Copy
`~/.parks-and-recs/reporter-signing.key` once yourself (a password manager is fine) to the same place, readable
only by you. The office never moves it by software.

Each cloud thread then shows on its own teammate, chosen by the role the thread names at the start of its title
(see [Seating threads](thread-seating.md)), whatever its branch. The same branch also names the **feature** (the part after the slash, such as
`show-questions-in-needs-you`), which the Board and Projects follow through Spec, Build, Review and Ship; only the
topic leaves the session, and only if it is letters, numbers and dashes. After you update the office, `parks-update`
publishes the reporter again; the line you pasted keeps working, so cloud threads send it too. What is not possible: there is no single
Claude setting that adds hooks to every project, computer and cloud environment at once. This is once per
cloud environment (and once per computer: `npm run office:connect-claude` also offers the team's helpers to every
project there).

### Cloud projects need the rules too

The standing rules block that `npm run office:connect-claude` can add to `~/.claude/CLAUDE.md` is read only by
Claude on your own computer. **Cloud project threads never read it.** For each Claude cloud project, paste these
lines into that project's own instructions, once:

- When you start a thread, begin its title with its role (for example `Builder: ...`) and put the two lines `Role: <role>` and `Feature: <topic or none>` at the very top of its instructions.
- After you open a pull request, subscribe to its check and review activity and wait for the event instead of polling.
- Report to the owner only once checks have passed on the current head and the pull request merges cleanly.
- If the owner says a pull request is already green, re-check at once and answer; never rely on an earlier status.
- Never ask the owner to check whether checks are green.
- For a project that has a build step: after a Builder finishes a build and before its pull request goes to the owner, start a Reviewer thread (`Role: Reviewer`) on that pull request, and tell the owner about it only after the review is done and its findings are fixed.
- For a project that has a build step: before each release, and after merges the owner will test by hand, start a QA tester thread (`Role: QA tester`) on the main branch. A quick fix still gets a Reviewer. Start these steps without being asked.

This is the same text the office's Connections card copies for you, one project at a time.

### Name your environments, and what the card tells you

Each cloud environment you use needs the signed setup line once (step 4). In the **Connections** card of the Control
tower, add the name of each environment so the office can check it: one that has reported shows when it last did, one
that never has shows "Not heard from yet" with the line to paste, and one that has been quiet for 3 days shows
"Silent for N days" with the same fix. An environment seen reporting that is not on your list shows "Not on your list"
with an **Add to my list** button; the office never adds one by itself. None of this counts as something that needs
you. The office cannot list an environment it was never told about and never heard from.

## 6. Check it works

Start a cloud thread in a connected repository and ask it something. Within a few seconds **Sam** goes to
work at his own desk. His row in Team and his name tag show a small **In the cloud** chip, and he shows
**Thinking**, then the tool he's using, then **Replied**. His card says where the work runs, for example
"Claude's cloud · Default". When several threads are busy at once (or one in the cloud and one on your
laptop), Sam's status comes from the most urgent one, and his card lists each, one line each. A cloud thread
that sends nothing for 30 minutes stops counting. One that was **using a tool** and then goes silent shows as
idle after 10 minutes (on your own computer a tool gets 30, because a long test run can be silent), and thinking
goes idle after 5 minutes everywhere. The next note from that thread brings it back at once.

If a thread stops to ask you something (a decision card, or Claude's question tool), the teammate shows in
**Needs you** with the line "Asked you a question" instead of Replied, and stays there until you answer. A message
that only ends with a question mark does not count: the office never reads message text.

The end of every cloud turn ("Replied") and of every session is sent before the thread moves on, so the cloud
can't pause the thread before that last note leaves. It adds at most 2 seconds to the end of a turn. Your cloud
environment's setup script already writes these hooks (`cloud-hooks.ts`), so a new thread picks them up on its
own; a thread that was already running keeps the old ones.

The last line of Team says whether cloud work can reach this office: **Cloud work: on**, or **Cloud work: not
set up · see docs/cloud-crew.md**. If Sam doesn't go to work:

- Did you restart the office after adding the `OFFICE_RELAY_…` lines? Run `npm run office:restart`.
- **Team says "Cloud work: Read key refused"?** The relay turned this office's read key away, so it can't collect anything.
  The office's log says so once too. This computer's read key must be the same value as the relay's
  `READ_KEY`. Copy it from your password manager (or rotate it), then replace it on this computer with the
  block in [Change the keys](#change-the-keys-rotate). The message goes away at the next good read.
  If a check by hand works but the office still says "refused", look for the key on more than one line (this
  prints only line numbers, never the key):

  ```bash
  grep -n 'OFFICE_RELAY_READ_KEY' ~/.parks-and-recs/office.env | cut -d= -f1
  ```

  More than one line? Run the [read key block](#change-the-keys-rotate) again: it keeps exactly one. The office
  uses the last line, the same as your shell, and its log names any setting written twice.

- `curl <relay>/health` should answer `{"status":"ok"}`.
- The office keeps working whether or not the relay answers, so cloud work that never shows is always a setup step.
- Check that the relay host is in **Allowed domains** and that the Network secret is on the same host.
- Check that the environment has both `OFFICE_RELAY_URL` and `NODE_USE_ENV_PROXY=1`, and a setup script.
- Only threads from a Claude project are missing? Check the setup script has the `cloud-hooks.ts` line.
- Cloud threads never show, even with the one-line setup? In a cloud thread, run
  `grep curl ~/.claude/environment-manager/setup-script-output`. If it mentions `No host part in the URL`, the
  setup line uses `$OFFICE_RELAY_URL` instead of the real address; replace it (see step 2 of "one line for all of them"), then start a new thread.

## Add another computer

For a computer that should show the Cloud crew when the relay already exists. You need the relay's address and
the **read key** (from your password manager, or from `office.env` on a computer that already has it), and the
**computer key** if this computer's own work should show on your other offices. Nothing changes on Cloudflare or
in the cloud environment.

**One command (recommended).** Run [the setup command](install.md#set-up-a-computer-with-one-command) on the new
computer. It installs whatever is missing, then asks for the relay address and the two keys at a hidden prompt
(Enter skips one), and restarts the office so it reads them. Run it again any time: it only asks for what is
still missing.

If the project is already on this computer, this is the same command:

```bash
cd ~/dev/parks-and-recs && bash scripts/setup.sh --ask-skipped
```

**Check it**, without showing any key: this lists the setting names only. You should see each name once.

```bash
grep -o '^OFFICE_RELAY_[A-Z_]*' ~/.parks-and-recs/office.env
```

Then start a cloud thread: it should appear on this computer's patio too.

**Also want this computer's own work on your other offices?** Paste the computer key when the setup command
asks for it (see [Share between your computers](#share-between-your-computers) for what it does). Skipped it?
Run the same command again: `--ask-skipped` asks for it once more.

## Share between your computers

Each computer runs its own office. With this, every office sends its own computer's activity notes to the
relay and reads your other computers' notes back, so they all show the same work within a few seconds. Nothing
new listens on any computer: each office only calls out to the relay.

**1. Make the computer key, once, on the first computer.** Run the setup command there:

```bash
cd ~/dev/parks-and-recs && bash scripts/setup.sh --ask-skipped
```

At the computer key prompt, type `new` and press Enter, then `y` to confirm. The setup signs you in to
Cloudflare if needed (in your browser), gives the new key to the relay as its `COMPUTER_KEY` (through wrangler's
input, never in a command line), saves it on this computer and restarts the office. It shows the key **once**:
save it in your password manager as "Parks & Recs relay computer key", then type `clear`.

A new key replaces the relay's old one, so type `new` only on the first computer. If the relay was put on
Cloudflare before sharing existed, run `npx wrangler deploy` in `apps/relay` once first.

By hand instead (in `apps/relay`): make a key as in step 2, then run `npx wrangler deploy` and
`npx wrangler secret put COMPUTER_KEY` and paste it.

Making the computer key with `new` also makes your **office code**: one secret line that a new computer pastes to
join (it carries only the relay's address and a join key, never your working keys). Find it on the Office code
card in the Control tower. To make the code without making new keys, run `npm run office:code -- new`.

**2. On each other computer**, run the same setup command and paste the office code when it asks (Ctrl+Shift+V
in most Linux terminals; nothing shows as you paste). Your first computer shows a Join requests row in Needs
you; press Approve, and the new computer receives the three working values sealed to it, so the relay never sees
them in the clear. It restarts the office for you. Setup asks again for the relay address and keys only when
you run it with `--ask-skipped`.

**3. Check it.** The office log says `Sharing with your other computers as "Home-PC"`. The name is the computer's
own name. To choose another (letters, numbers, spaces and dashes, up to 24), change `Desk PC` below to the name
you want, then paste it:

```bash
F=~/.parks-and-recs/office.env
( umask 077; grep -v '^OFFICE_DEVICE=' "$F" > "$F.new"; echo 'OFFICE_DEVICE=Desk PC' >> "$F.new" ) && mv "$F.new" "$F"
cd ~/dev/parks-and-recs && npm run office:restart
```

Start a Claude Code session on one computer: within about 5 seconds the other office shows it, and the
agent's card says "Runs on Home-PC".

**Good to know:**

- The office adds `OFFICE_INSTALL_ID=…` to `office.env` by itself. It's a random id, so two computers can never
  share under the same name. If two do, the second one doesn't share and its log says to set `OFFICE_DEVICE`.
- The "thinking about" topic never leaves its computer, and notes carry only the allow-listed facts.
- If the relay is down, each office keeps showing its own computer's work and catches up when it's back.
- An office that was off for more than a day misses the other computers' notes from that time. Its live
  view is right again within seconds.

## Change the keys (rotate)

Do this if a key may have leaked, or once in a while:

1. Make a new key (step 2), then `npx wrangler secret put WRITE_KEY`, `READ_KEY` or `COMPUTER_KEY` with the
   new value.
2. For the write key: update the Network secret in the cloud environment.
3. For the read key or the computer key: replace it on each computer with the blocks below.

The old key stops working the moment the relay has the new one.

**The short way.** On the Office code card in the Control tower, **Change the keys** (or
`npm run office:code -- change-keys`) makes new read and computer keys, puts them on the relay and on this
computer, and makes a new office code. Each other computer then joins again with the new code.

The setup command never changes a key that is already saved, so replacing one is a short paste. Each block
asks for the new key at a hidden prompt (nothing shows while you paste; press Enter after), replaces the old
line instead of adding a second one, and keeps the file readable only by you. Pressing Enter without a key
changes nothing.

**New read key:**

```bash
F=~/.parks-and-recs/office.env; printf 'New read key: '; read -rs KEY; echo; [ -n "$KEY" ] && ( umask 077; grep -vE '^[[:space:]]*(export[[:space:]]+)?OFFICE_RELAY_READ_KEY=' "$F" > "$F.new"; printf 'OFFICE_RELAY_READ_KEY=%s\n' "$KEY" >> "$F.new" ) && mv "$F.new" "$F" && echo Saved.; unset KEY
```

**New computer key:**

```bash
F=~/.parks-and-recs/office.env; printf 'New computer key: '; read -rs KEY; echo; [ -n "$KEY" ] && ( umask 077; grep -vE '^[[:space:]]*(export[[:space:]]+)?OFFICE_RELAY_COMPUTER_KEY=' "$F" > "$F.new"; printf 'OFFICE_RELAY_COMPUTER_KEY=%s\n' "$KEY" >> "$F.new" ) && mv "$F.new" "$F" && echo Saved.; unset KEY
```

**Then restart the office** so it reads the new key:

```bash
cd ~/dev/parks-and-recs && npm run office:restart
```

## Turn it off

- **Sharing only:** on a computer, paste this. That office stops sending, and keeps showing cloud work and your
  other computers.

  ```bash
  F=~/.parks-and-recs/office.env
  ( umask 077; grep -vE '^[[:space:]]*(export[[:space:]]+)?OFFICE_RELAY_COMPUTER_KEY=' "$F" > "$F.new" ) && mv "$F.new" "$F"
  cd ~/dev/parks-and-recs && npm run office:restart
  ```

- **Office only:** paste this to remove all the relay lines on a computer. Cloud work stops counting after 30
  quiet minutes.

  ```bash
  F=~/.parks-and-recs/office.env
  ( umask 077; grep -v '^OFFICE_RELAY_' "$F" > "$F.new" ) && mv "$F.new" "$F"
  cd ~/dev/parks-and-recs && npm run office:restart
  ```

- **Everything:** in `apps/relay`, run `npx wrangler delete`. This removes the relay and its notes.
