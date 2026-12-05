# The Cloud crew: see your cloud sessions in the office

When you start a Claude session in the cloud, for example a thread from the Claude app on your phone, it
runs on Anthropic's computers and not on yours. Your office only listens on your own computer
(`127.0.0.1`). So cloud sessions can't reach it directly.

The **relay** fixes that. It's a small mailbox on Cloudflare's free plan:

1. A cloud session drops a short activity note in the relay. It needs the **write key** to do that.
2. Your office checks the relay every few seconds for new notes. It needs the **read key** for that.
3. The office shows each note at a desk on the Cloud crew patio.

Nothing new listens on your computer. The notes follow the same rules as local ones: no prompts, no code, no
file names and no command text, and the relay keeps them for at most 24 hours.

You need:

- a free Cloudflare account,
- this repository on your computer (`~/dev/parks-and-recs`),
- about 15 minutes.

> Never paste a key into a chat, an issue or a pull request. Keys go only where this guide says.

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

Then restart the office:

```bash
npm run office:update
```

The office only uses an `https` address, and only a read key at least 43 characters long. If either is
missing or wrong, the office starts as usual without a Cloud crew.

## 4. Let cloud sessions post to the relay

Do this in the Claude app: open **Project settings → Environment** for the project, then add a cloud
environment or edit the one you use.

1. **Network access:** under **Allowed domains**, add your relay's host, for example
   `parks-and-recs-relay.<your-name>.workers.dev`. Keep **Allow package managers** ticked.
2. **Environment variables:** add
   `OFFICE_RELAY_URL=https://parks-and-recs-relay.<your-name>.workers.dev`.
3. Save the environment. Then open the gear beside it and add a **Network secret** for the relay's host,
   with the **first key** (the write key) as the value. The environment adds the key to requests to that
   host on the way out, so the key is never visible inside the session.

New cloud sessions on that environment use these settings. Sessions that are already running don't.

Full reference: <https://code.claude.com/docs/en/cloud-environments#network-access>.

## 5. Connect a repository

A cloud session only reports to the relay when the repository it works in runs the reporter on Claude Code's
hooks. Cloud sessions don't read the settings on your own computer, so these hooks have to be committed in
the repository. This step comes in a later update (Cloud crew task 3.3), after one real cloud session has
checked the exact setup.

## 6. Check it works

Start a cloud thread in a connected repository and ask it something. Within a few seconds a new character
should appear on the patio in front of the office. It's named after the session, and it shows
**Thinking**, then the tool it's using, then **Replied**. If nothing shows:

- `curl <relay>/health` should answer `{"status":"ok"}`.
- The office keeps working whether or not the relay answers, so a missing patio is always a setup step.
- Check that the relay host is in **Allowed domains** and that the Network secret is on the same host.

## Change the keys (rotate)

Do this if a key may have leaked, or once in a while:

1. Make a new key (step 2), then `npx wrangler secret put WRITE_KEY` or `READ_KEY` with the new value.
2. For the write key: update the Network secret in the cloud environment.
3. For the read key: update `OFFICE_RELAY_READ_KEY` in `office.env`, then `npm run office:update`.

The old key stops working the moment the relay has the new one.

## Turn it off

- **Office only:** remove the two `OFFICE_RELAY_…` lines and restart. The office forgets the patio after a
  day.
- **Everything:** in `apps/relay`, run `npx wrangler delete`. This removes the relay and its notes.
