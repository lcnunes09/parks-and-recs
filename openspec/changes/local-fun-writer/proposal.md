# Proposal: Local fun, a free model that writes the agents' free-time lines

## Why

The agents' chatter, invites, daily thoughts and Monday speech are written by a small paid model, inside a small
daily allowance. That keeps the cost low, but it also keeps the agents' voice short and rationed.

The owner's computer has a strong graphics card and plenty of memory, so a capable model can run on the same
machine at no cost per line. Running it locally also keeps every word inside the computer. This proposal lets the
office use such a model for the agents' fun lines, as an option the owner switches on, with the paid model
unchanged when it is off.

## What changes

- **A "Local fun" switch for the whole office on the computer that runs it.** It is **off by default**. Turning it
  on is a deliberate step; turning it off is one click and takes effect at once.
- **A separate, closed-off model service for the office.** It is its own service on this computer, set up for the
  office alone. The owner's other model services for other projects are never used, changed or stopped. The service
  has no internet access, can see none of the owner's folders and answers only to this computer. The model is
  large enough to write well but sized to share the computer comfortably (about 14 billion parameters).
- **A choice of how it works with the paid model**, shown next to the switch:
  - **Back up the paid model** (the default when the switch is first turned on): the paid model keeps writing as
    today, and the local model steps in when the paid allowance is used up, the paid key is missing or a paid call
    fails.
  - **Replace the paid model**: the local model writes the fun lines, and the paid model is used only if the local
    one is not available and the paid allowance still has room.
- **It is always visible.** A "Local fun" chip shows whether it is off, ready, writing or not available. A line
  says how many lines it wrote today. A line written locally carries a small "local" mark in the chat, like the
  "fun tokens" mark on paid lines.
- **It fails calmly.** If the service is not running, not ready, too slow or answers badly, the office falls back to
  what it does today (paid lines if allowed, otherwise written lines). The owner sees the chip say "not available"
  and nothing else breaks.
- **Setup help.** A short guide and a copy-and-paste setup block get the service running, check it and stop it.

## What the local model sees

Only what the paid model sees today: the agents' names, jobs and personalities, the place, their mood and the time
of day, plus the day's counts. Never prompts, replies, code, file names, projects or secrets. Everything it writes
is checked the same way as today's lines and is only ever shown, never carried out.

## Out of scope

- Agents choosing what to do (see the separate change `local-free-time-choices`).
- Anything that reaches outside the office: the web, files, messages, other projects. That is a later, separate
  proposal that needs its own approval.
- Setting up or changing the owner's existing model services for other projects.
- Using the local model for any agent's real work.
- A second computer sharing the local model. Each computer that runs the office has its own switch and service.

## Sign-off points for the owner

1. The default is **off**, and "back up" is the mode offered first.
2. The service is private to the office: no internet and no folders, this computer only. This is a firm rule, confirmed by the owner, not a default that can be loosened.
3. The model size target (about 14 billion parameters) and that the owner downloads it herself, by name.
4. The setup block is for the owner to run; the office never installs or starts the service by itself.

## Settings screen, for the UX designer to draw

A **Local fun** card on the Control tower (the office's settings area), in the same style as the other per-computer
switches. Top to bottom:

1. **Title row:** "Local fun", the state chip (Off, Ready, Writing, Not available) and the switch. Off by default.
2. **One calm sentence:** what it does ("The agents' free-time lines are written by a model that runs on this
   computer, free, with no internet.") and what it never does ("It never touches your files, projects or the web.").
3. **Mode:** two choices with a short line each: "Back up the paid model" (selected first) and "Replace the paid
   model". Greyed while the switch is off.
4. **Facts line:** the model name, "lines written today", and "last check" time.
5. **Buttons:** "Check" (re-tests the service now) and "Setup guide" (opens the guide). When the chip says Not
   available, one plain reason and the one next step appear here, for example "The service is not running. Start it,
   then press Check."
6. **After the second change (choices):** a second switch row "Let agents choose their free time" with the same
   chip idea, plus a small "Last choices" list the owner can open to read what was chosen and when.

States to draw: off; on and ready; on and writing; on and not available (service down, model missing); first time
turning on (the plain "what it will and won't do" message); phone width; light and dark.

## Open questions

1. **Daily limit on local lines.** Local lines cost nothing, but the computer is shared with the owner's other work.
   Proposed: the same pace as today's paid lines and a generous daily cap per agent, set after a short speed test on
   the owner's computer. Which feels right once she sees it running?
2. **Which model.** The target is a 14-billion-parameter class model that fits her graphics card with room to spare.
   The exact name is a setting and is decided after the speed test, because model names change quickly.
3. **Where the controls live.** Proposed: a card in the Control tower. If the office gets a dedicated Settings page
   later, the card moves there unchanged.
4. **Monday speech and daily thoughts.** Proposed: they follow the same mode as other lines. Say if the longer pieces
   should stay with the paid model even in "Replace".
