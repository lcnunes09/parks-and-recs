# Proposal: A read-only dashboard for widgets on your computer

## Why

You are building a small widget for your PC that shows how your team is doing at a glance, without opening the
office window. The widget needs to ask the office "who is working on what right now?".

Today the only way in is the office's own key. That key can also send activity notes, open approval questions
and check the model rule. A widget only needs to look, so giving it that key would hand it far more power than it
needs. If the widget, or the tool it runs in, ever leaked its key, someone on your computer could fake activity in
your office.

So the widget gets its own key that can only read a short, safe summary, and nothing else.

## What Changes

- **A dashboard summary.** The office answers one new question: the team's current states. It gives each
  agent's id and state (and the project it is on, when it is working), each teammate's name, how many approval
  questions are waiting, and today's token numbers when the fun budget is on.
- **Only safe facts.** The summary never contains prompts, code, files, commands, labels, topics, session names,
  computer names, model names or any key. It is the same kind of facts the activity reporter is allowed to send,
  cut down further.
- **Its own key.** The first time the office starts it makes a second key, the dashboard key, in its own file
  next to the office's key, readable only by you. The dashboard key opens the summary and nothing else: it cannot
  send notes, ask or answer questions, check the model rule or open the office window.
- **The office key stays as it is.** Your reporter, hooks and office window keep working with no change. The
  office key does not open the dashboard summary, so each key does one job.
- **Same safety rules as the rest of the office.** Only this computer can ask, the host name must be this
  computer's, other websites cannot read the answer, and the answer is never cached.
- **A new dashboard key when you want one.** Delete the dashboard key file and restart the office. Your office
  key is not touched.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-server`: a read-only dashboard summary with its own key.

## Impact

- `apps/server`: one new read route, a second key file, and the setting for where it lives.
- `docs/install.md`: what the dashboard key file is and how to get a new one.
- No new dependency. 0 tokens. Nothing leaves your computer.
