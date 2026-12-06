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
2. Your office checks the relay every few seconds for new notes. It needs the **read key** for that.
3. The office shows each note on the teammate who did the work, at their own desk. A cloud thread's main
   session is Sam (the Generalist); a helper from your roster is itself. Nobody new appears.

Nothing new listens on your computer. The notes follow the same rules as local ones: no prompts, no code, no
file names and no command text, and the relay keeps them for at most 24 hours.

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

**Why Cloudflare:** the free plan has no server to patch. One "Durable Object" keeps the notes in order. The
relay checks for new notes every 5 seconds, which uses about a sixth of the free daily limit even if the
office is open all day.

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

Add two lines to `~/.parks-and-recs/office.env`, the same file that holds your office key:

```text
OFFICE_RELAY_URL=https://parks-and-recs-relay.<your-name>.workers.dev
OFFICE_RELAY_READ_KEY=<the second key>
```

Then restart the office, so it reads the new lines (the office reads `office.env` only when it starts):

```bash
npm run office:restart
```

It says "The office is running again" when it's back. `office:update` only restarts when there is a new
release, so it's not the way to pick up a changed setting.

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

**Other repositories** come in a later update, once one real cloud session here has shown the setup works.

## 6. Check it works

Start a cloud thread in a connected repository and ask it something. Within a few seconds **Sam** goes to
work at his own desk. His row in Team and his name tag show a small **In the cloud** chip, and he shows
**Thinking**, then the tool he's using, then **Replied**. His card says where the work runs, for example
"Claude's cloud · Default". When several threads are busy at once (or one in the cloud and one on your
laptop), Sam's status comes from the most urgent one, and his card lists each, one line each. A cloud thread
that sends nothing for 30 minutes stops counting.

The last line of Team says whether cloud work can reach this office: **Cloud work: on**, or **Cloud work: not
set up · see docs/cloud-crew.md**. If Sam doesn't go to work:

- Did you restart the office after adding the `OFFICE_RELAY_…` lines? Run `npm run office:restart`.
- **Team says "Cloud work: Read key refused"?** The relay turned this office's read key away, so it can't collect anything.
  The office's log says so once too. `OFFICE_RELAY_READ_KEY` in this computer's `office.env` must be the same
  value as the relay's `READ_KEY` (copy it from a computer where cloud work shows, or rotate it: see
  "Change the keys"). Then run `npm run office:restart`. The message goes away at the next good read.

- `curl <relay>/health` should answer `{"status":"ok"}`.
- The office keeps working whether or not the relay answers, so cloud work that never shows is always a setup step.
- Check that the relay host is in **Allowed domains** and that the Network secret is on the same host.
- Check that the environment has both `OFFICE_RELAY_URL` and `NODE_USE_ENV_PROXY=1`, and a setup script.
- Only threads from a Claude project are missing? Check the setup script has the `cloud-hooks.ts` line.

## Add another computer

For a computer that should show the Cloud crew when the relay already exists. You need the relay's address and
the **read key** (from your password manager, or from `office.env` on a computer that already has it), and the
**computer key** if this computer's own work should show on your other offices. Nothing changes on Cloudflare or
in the cloud environment.

**One command (recommended).** Run [the setup command](install.md#set-up-a-computer-with-one-command) on the new
computer. It installs whatever is missing, then asks for the relay address and the two keys at a hidden prompt
(Enter skips one), and restarts the office so it reads them. Run it again any time: it only asks for what is
still missing.

**By hand.** Run these in a terminal on the new computer. The key is typed at a hidden prompt, so it never shows on screen
and never lands in your shell history:

```bash
cd ~/dev/parks-and-recs && git pull && npx -y npm@12.2.3 ci   # the office must be installed and up to date
F=~/.parks-and-recs/office.env

# 1. The relay's address (change <your-name> to yours)
echo 'OFFICE_RELAY_URL=https://parks-and-recs-relay.<your-name>.workers.dev' >> "$F"

# 2. The read key, at a hidden prompt: paste it, then press Enter
printf 'Read key: '; read -rs KEY; echo; echo "OFFICE_RELAY_READ_KEY=$KEY" >> "$F"; unset KEY

# 3. Only you can read the file, then restart the office so it reads the new lines
chmod 600 "$F" && npm run office:restart
```

**Check it**, without showing any key: this lists the setting names only. You should see both lines once.

```bash
grep -o '^OFFICE_RELAY_[A-Z_]*' ~/.parks-and-recs/office.env
```

If a name shows twice, open `office.env` in an editor and delete the older line. Then start a cloud thread:
it should appear on this computer's patio too.

**Also want this computer's own work on your other offices?** Add the computer key the same way, then restart
(see [Share between your computers](#share-between-your-computers) for what it does):

```bash
F=~/.parks-and-recs/office.env
printf 'Computer key: '; read -rs KEY; echo; echo "OFFICE_RELAY_COMPUTER_KEY=$KEY" >> "$F"; unset KEY
npm run office:restart
```

## Share between your computers

Each computer runs its own office. With this, every office sends its own computer's activity notes to the
relay and reads your other computers' notes back, so they all show the same work within a few seconds. Nothing
new listens on any computer: each office only calls out to the relay.

**1. Make the computer key, once.** In `apps/relay`, make a third key (as in step 2) and give it to the relay:

```bash
npx wrangler deploy                  # once, so the relay knows about computer notes
npx wrangler secret put COMPUTER_KEY # paste the new key
```

**2. On each computer**, add these lines to `~/.parks-and-recs/office.env` (the first two may already be there
from step 3):

```text
OFFICE_RELAY_URL=https://parks-and-recs-relay.<your-name>.workers.dev
OFFICE_RELAY_READ_KEY=<the read key>
OFFICE_RELAY_COMPUTER_KEY=<the computer key>
```

Every computer uses the same three values. Then restart that computer's office with `npm run office:restart`.

**3. Check it.** The office log says `Sharing with your other computers as "Home-PC"`. The name is the computer's
own name. To choose another, add `OFFICE_DEVICE=Desk PC` (letters, numbers, spaces and dashes, up to 24) and
run `npm run office:restart`. Start a Claude Code session on one computer: within about 5 seconds the other office shows it, and the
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
3. For the read key or the computer key: update `OFFICE_RELAY_READ_KEY` or `OFFICE_RELAY_COMPUTER_KEY` in
   `office.env` on each computer, then `npm run office:restart`.

The old key stops working the moment the relay has the new one.

## Turn it off

- **Sharing only:** remove `OFFICE_RELAY_COMPUTER_KEY` on a computer and run `npm run office:restart`. That office stops sending,
  and keeps showing cloud work and your other computers.
- **Office only:** remove the `OFFICE_RELAY_…` lines and run `npm run office:restart`. Cloud work stops counting after 30 quiet minutes.
- **Everything:** in `apps/relay`, run `npx wrangler delete`. This removes the relay and its notes.
