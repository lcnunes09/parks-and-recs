# Proposal

## Why

The office runs in the background and hears what your Claude Code sessions do, but the only way to see it is a
log in a terminal. This change puts the office on screen: a cozy, green, isometric office in your browser
where every agent has a face, a desk of its own and a status you can read at a glance, and where anything
that needs you is impossible to miss. It is the core that office life (walking, chat, pets, games) will be
built on next.

You shaped this with three rounds of feedback on the
[clickable prototype](https://claude.ai/artifact/XzR2Ue1ipkGVCMiBd5E2aq). You chose "core first, life next":
this change builds the core, and the rest follows as small proposals of its own.

## What Changes

- **Open the office in your browser.** One command prints a private link. After the first visit the browser
  remembers the key, so `http://localhost:4317` is enough.
- **An isometric low-poly office on a green lot**, in the look of your two references: team areas on
  coloured rugs, low planters and glass walls between them, a café, a game corner, a sofa corner, a living
  green wall, bookshelves and lots of plants. Outside is a lakeside park with a street, picked by the UX
  designer. You can turn, zoom and reset the view.
- **Every agent has a face and a look** (skin, hair, an accessory such as glasses or headphones) and **a
  personal desk** with up to three items it picked (a plant, a mug, a lamp…). Looks and desk items live in the
  team roster, so they are versioned and reviewable like everything else.
- **You are there too**, as the CEO, in your corner office, with a crown on your name tag.
- **Status at a glance:** each character's pose, coloured dot and speech bubble show what it is doing: typing
  with the activity above it, a thinking bubble, a raised hand with an orange ring when it needs you, a wave
  to a helper, a stretch when done, a relaxed lean when free, and an empty chair with "back later" when off
  shift. Working agents show their project on the name tag.
- **"Doing now" in plain words:** from what the office already receives (the tool, such as "Editing a file")
  or, when a note carries one, the agent's own short status line. No new private data is collected.
- **Needs you:** a tray that is always visible lists every agent waiting for your OK, in which project and
  for how long, with "Show me" to jump to it. A count shows in the summary line. You still answer in Claude
  Code for now; answering from the office is a later change, so nothing can be approved by accident.
- **Tabs:** *Office* (the room), *Projects* (every project the office works on, who is in it now, and how
  many asks wait there), and *Board* (every agent: status, doing now, project, how long).
- **The office grows with the team.** Add an agent to the roster and it gets a desk in the new-hires area;
  when that fills up, a new wing opens. Seats never move once given.
- **Live and calm:** changes appear within a second; if the office restarts, a banner says it is
  reconnecting and the picture comes back by itself. Without 3D, or with reduced motion, the panels still
  work and motion is turned down.

### Out of scope (next proposals, in this order)

1. **Office life:** walking to the café, game corner, garden and door; ping-pong only with two players;
   pets; you walking around as the CEO; shift arrivals and departures.
2. **Chat:** agents talking in bubbles and a chat log, paid from the fun wallet.
3. **Answering from the office:** approve or deny an ask in the Needs you tray (fail closed).
4. **Tokens:** the Tokens tab and token columns on the Board (model, work tokens, fun wallet, month view).
   The office does not receive token counts yet, so showing them now would mean showing made-up numbers.
5. **Hiring from the office** and the scenery picker. Today the team grows by editing the roster.

### Sign-off points

- You approve this proposal by merging it.
- New building blocks for the browser view and for serving it, listed with versions in the design.
  Approving the proposal approves them.
- The roster gains optional fields for each agent's title, looks and desk items.

## Capabilities

### New Capabilities

- `office-view`: what you see and do in the office window: the room and its areas, each agent's character,
  desk and status, you as CEO, the Needs you tray, the Projects and Board tabs, how the office grows, and how
  the window stays live, private and usable without 3D.

### Modified Capabilities

- None. The office server keeps its approved rules; it also serves the office page and shares the team list.

## Impact

- A new browser part of the project; the server learns to serve its page.
- The roster gains optional title, look and desk-item fields; existing rosters keep working.
- Releases include the ready-built office page, so updating stays one command.
- Browser tests run in the pipeline for the first time.
