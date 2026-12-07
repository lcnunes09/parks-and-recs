# Proposal: Muse gets a desk (when it works in your browser)

## Why

You use Meta's **Muse** personal agent on your phone and as the Muse extension in Microsoft Edge, and you want
it in the office as a teammate, like Remy for Codex (2026-12-07). Today the office cannot see Muse at all.

We checked what Muse can tell the office (details and sources in `design.md`). The honest answer is: **much
less than Claude Code or Codex.**

| Where you use Muse | Can it report to the office? | Why |
| --- | --- | --- |
| **Muse app on your phone** | **No.** | The app has no hooks, no developer API and no way to send updates out. It does its work on Meta's own computers, not yours. |
| **muse.ai on the web, or the Muse extension in Edge** | **Partly.** | Muse itself still sends nothing. But a small helper of our own, installed in your Edge, can notice that Muse is open or working in a tab and tell the office, without ever reading what Muse or you write. |
| **A Muse "connector" that calls the office** | **Not now.** | Muse can call outside tools, but only ones on the public internet. That would mean a door into the office from Meta's cloud, and Muse would only knock when it remembers to. Same reason ChatGPT chat isn't connected. |

So this change gives Muse a desk and lets the office see the part we honestly can: **Muse working in your
Edge browser.** Everything else (your phone, Muse working on Meta's computers) is invisible, and then Mira is
simply free, like any teammate with nothing to do.

## What the office can and can't see

| What Muse is doing | Seen? | What you'll see |
| --- | --- | --- |
| A task Muse runs in its own tabs in your Edge | **Yes**, that it is working (not what it does or which sites) | A teammate working at a desk, "Working in your browser" |
| Muse open in an Edge tab (muse.ai) while you chat | **Partly**: only that the tab is open and in front | Mira at her desk, "Muse is open" |
| Chatting in the Muse side panel only | **No**: no other extension can see that panel | Mira free, doing office life |
| Anything you start on your phone | **No** | Mira free |
| Muse working on its own on Meta's computers (tasks in its cloud browser, scheduled or background tasks) | **No**, even if Edge is open | Mira free |

The office never reads what you or Muse write, which sites Muse visits, or your other tabs. "Access" here means
only: the helper can tell that Muse's own task tabs exist and are loading.

## What Changes

- **A new teammate for Muse.** One new agent, working name **Mira (Muse)**, with her own face, look and desk
  in the new-hires area. You can rename her in one line, as with everyone else.
- **One teammate per Muse task, like everything else.** Same rule as parallel Claude threads
  (`one-teammate-per-thread`) and Codex sessions (`connect-codex-windows-app`): the first Muse task shows on
  Mira; each extra Muse task running at the same time in Edge gets an **extra teammate** with the Muse chip, who
  sits at a free new-hires desk while that task runs and leaves when it ends or goes quiet for 30 minutes.
  Three Muse tasks in Edge means three people working, not one Mira doing everything.
- **Free when you aren't using it.** When the office sees no Muse task and no Muse tab in front, Mira is free
  and lives office life (coffee, chats, the park) like any idle teammate, at 0 tokens. Her card says "The office
  only sees Muse working in Edge", so a free Mira never claims Muse is doing nothing on your phone.
- **A tiny Edge helper, made by us.** You add the office's own small extension to Edge once. It only watches
  for two things: a muse.ai tab, and the tabs Muse opens to do a task for you. It never reads page text,
  addresses of other tabs, your chats with Muse, or anything you type. It tells only the office on your own
  computer, never the internet.
- **No "waiting for your OK".** Muse asks you inside its own panel, which no other extension can see, so its
  teammates are never shown waiting for you.
- **Clearly an outside tool.** Muse teammates carry a "Meta Muse" badge, and their cards say "Runs in: Meta Muse
  (Edge)". Muse does not say which model it uses, so the card says "Model: not shared by Muse". The Sonnet 5.5
  rule for the Claude team does not apply to them.
- **Its own key, separate from the office key.** The helper gets a key of its own that can only move Muse
  teammates. If it ever leaked, it could not read anything, answer approvals or pretend to be Claude or Codex.
- **No cost, no Meta key.** 0 tokens. Muse keeps running on your own Meta account; the office never asks for
  or stores your Meta sign-in.

## Out of scope

- Muse on your phone (not possible today; we re-check if Meta adds a developer API or hooks).
- A Muse connector reaching the office through the internet (would need your separate security decision).
- Meta's terminal coding tool **Muse Code**. It has hooks like Codex and could be connected the Codex way, but
  you said you don't use it. Its own proposal if you ever do.
- ChatGPT chat (unchanged: no hooks, and it needs a public address).

## Sign-off points

1. **This proposal** (merging the spec PR).
2. **Adding an extension to your Edge.** It is loaded from this repository in Edge's developer mode, not from a
   store; Edge will show a "developer mode extensions" notice you can dismiss. You approve this when you install it.
3. The prototype (v6) gets Mira's desk and badge first, as the UX designer, with the usual design check.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-events`: Muse in your browser becomes a fourth known sender, with only "open", "working" and "quiet", per task.
- `activity-reporter`: the Edge helper's privacy, speed and connect rules.
- `agent-state`: one teammate per Muse task; extra Muse teammates come and go; free when nothing is seen.
- `agent-harness`: the "Meta Muse" badge, "Runs in" line, "model not shared" and what the office can't see.
- `office-server`: a second, narrow key that can only report Muse.

## Impact

- `packages/core`: one new sender and the Muse kind.
- New `apps/muse-helper`: a small Edge (Chromium) extension, no new npm dependency.
- `apps/server`: the Muse key, checked separately from the office key.
- `team/roster.yaml`: one new agent (working name Mira); extra Muse teammates come from the same pool of extra
  teammates as extra Codex sessions.
- `apps/web`: badge and card lines. Prototype v6 first.
- `docs/install.md`: adding the helper to Edge on Windows while the office runs in WSL.
