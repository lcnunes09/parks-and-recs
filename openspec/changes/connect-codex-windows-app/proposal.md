# Proposal: Every Codex session shows in the office, in the terminal and the Windows app

## Why

You use ChatGPT on your desktop and phone, and you asked to see that work in the office (2026-12-07). Remy, your
Codex teammate, now works when Codex runs inside Ubuntu (WSL), next to the office. But the Codex in the
**Windows ChatGPT/Codex desktop app** keeps its settings in Windows, not in Ubuntu, so Remy never hears from it.

We checked again what each OpenAI app can tell the office (details and sources in `design.md`):

| Where you use OpenAI | Can it tell the office what it is doing? | Verdict |
| --- | --- | --- |
| **Codex in Ubuntu (WSL)** | Yes, through hooks. Done: that's Remy. | Built |
| **Codex in the Windows desktop app** | Yes. It reads the same kind of hooks file, but from your Windows folder, and it can run a Windows command that hands the note to Ubuntu. | **This proposal** |
| **ChatGPT chat** in the desktop app | No. Plain chats have no hooks and send no events anywhere. ChatGPT can call an outside tool only when it decides to, and only one on the public internet. | Not possible to show reliably |
| **ChatGPT on your phone** | No. The phone app has no hooks, and custom tools can't be added there. | Not possible |

So for plain ChatGPT chats the honest answer is: **the office can't see them**. OpenAI gives no signal when you
start a chat or what ChatGPT is doing. "MCP events" sound close, but they run the other way: they let an outside
service push news *into* ChatGPT. The only workaround would be a "check in with the office" tool that ChatGPT
calls when you ask it to. It would be unreliable (ChatGPT decides when to call it), it would not work on the
phone, and it would need a public, signed-in door into your relay. We don't recommend it, and it is not in this
proposal.

The work that ChatGPT's desktop app does as a coding agent is Codex, and that part we can show.

## What Changes

- **One more connect step, same command.** `npm run office:connect-codex` also finds the Windows app's Codex
  settings and offers to connect them too. As today, it shows exactly what it adds, keeps a backup, and changes
  nothing until you say yes. `office:disconnect-codex` puts both back exactly as they were.
- **One teammate per Codex session.** If you run 2, 3 or 4 Codex sessions at once, you see 2, 3 or 4 people
  working, not one Remy doing everything (your feedback, 2026-12-07). The first session shows on Remy. Each
  extra session gets an **extra teammate** with the Codex chip, who joins at a free new-hires desk while that
  session runs and leaves when it ends or goes quiet for 30 minutes. This is the same rule as for parallel
  Claude threads (proposal `one-teammate-per-thread`), so the office behaves the same for both.
- **Where each one runs.** Each card says where its session runs (the desktop app or your terminal), the same
  way it does for Claude sessions.
- **Same privacy and speed.** The Windows app hands each note to the same small reporter in Ubuntu, which
  sends only the basics. The office stays private on your computer: nothing is opened to the internet.
- **You trust the hooks once in the app.** In the app: **Review hooks** (or Settings > Hooks).

Not in this change: plain ChatGPT chats and the phone app (not possible, see above), Gemini CLI and Cursor.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `activity-reporter`: the Codex connect command also connects the Windows app's Codex; notes say which
  of the two the work came from.
- `agent-state`: each Codex session gets its own teammate; extra Codex sessions get extra teammates who leave
  when their session ends.

## Impact

- `packages/hooks`: find the Windows Codex folder from Ubuntu, add Windows-only hook commands that call into
  Ubuntu, and report which side a note came from.
- `packages/core`: the office gives each Codex session its own teammate, adding and removing extra teammates
  (looks made from the session id, so every computer agrees).
- `apps/web`: extra teammates at new-hires desks with the Codex chip; each card shows where its session runs.
  Prototype first (UX designer).
- Order: merge after `one-teammate-per-thread`, which defines the shared rule for extra teammates.
- `docs/install.md`: the Windows app step.
- No new dependency. 0 tokens. No OpenAI key. Nothing opened to the internet.
