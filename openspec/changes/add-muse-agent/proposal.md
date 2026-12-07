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
Edge browser.** When you use Muse on your phone, its teammate is shown as away, not working.

## What Changes

- **A new teammate for Muse.** One new agent, working name **Mira (Muse)**, with her own face, look and desk
  in the new-hires area. You can rename her in one line, as with everyone else.
- **A tiny Edge helper, made by us.** You add the office's own small extension to Edge once. It only watches
  for two things: a muse.ai tab, and the tabs Muse opens to do a task for you. It never reads page text,
  addresses of other tabs, your chats with Muse, or anything you type. It tells only the office on your own
  computer, never the internet.
- **What you will see.** Mira sits down when you open Muse in Edge, shows "Working in your browser" while Muse
  is doing a task in its own tabs, and gets up to relax a few minutes after Muse goes quiet or you close it.
  "Waiting for your OK" is **not** shown for Muse, because Muse asks you inside its own panel, which no other
  extension can see.
- **Clearly an outside tool.** Mira's name tag carries a "Meta Muse" badge, and her card says "Runs in: Meta
  Muse (Edge)". Muse does not say which model it uses, so the card says "Model: not shared by Muse". The
  Sonnet 5.5 rule for the Claude team does not apply to her.
- **Its own key, separate from the office key.** The helper gets a key of its own that can only move Mira.
  If it ever leaked, it could not read anything, answer approvals or pretend to be Claude or Codex.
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

- `agent-events`: Muse in your browser becomes a fourth known sender, with only "open", "working" and "quiet".
- `activity-reporter`: the Edge helper's privacy, speed and connect rules.
- `agent-harness`: the "Meta Muse" badge, "Runs in" line and "model not shared".
- `office-server`: a second, narrow key that can only report Muse.

## Impact

- `packages/core`: one new sender and the Muse kind.
- New `apps/muse-helper`: a small Edge (Chromium) extension, no new npm dependency.
- `apps/server`: the Muse key, checked separately from the office key.
- `team/roster.yaml`: one new agent (working name Mira).
- `apps/web`: badge and card lines. Prototype v6 first.
- `docs/install.md`: adding the helper to Edge on Windows while the office runs in WSL.
