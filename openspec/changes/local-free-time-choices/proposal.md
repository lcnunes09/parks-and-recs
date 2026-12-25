# Proposal: Agents choose their own free time

## Why

Today a free agent picks where to go with weighted dice: its needs make some spots more likely, and some chance
keeps it from looking scripted. It works, but every agent follows the same kind of rule. With a free local model
(see `local-fun-writer`), the agents can instead choose for themselves what to do next, in their own character,
without any cost per choice.

## What changes

- **A second switch, "Let agents choose their free time", that only works when Local fun is on.** It is off by
  default and is separate from Local fun, so the owner can have written lines without choices.
- **Agents choose from a fixed menu.** When a free agent is ready for its next break, the local model is shown the
  agent's personality, its needs, the time of day and the menu, and picks one entry. The menu is the things an agent
  can already do in the office: go to a spot (café, sofa corner, game corner, lakeside park, lunch table), and what
  it does there, such as eat, drink something, read, play a game, rest, walk by the lake, or chat with a teammate
  who is free. The office carries the choice out with the same walking and animations as today.
- **The model only chooses; the office does everything.** The model cannot invent a place, an object or an action.
  An answer that is not on the menu is ignored and the usual weighted dice decide instead.
- **Agents stay themselves.** Needs still matter: an agent whose needs are very low still gets pushed to the right
  spot, and work always wins, exactly as today. A choice never keeps an agent from its desk when work arrives.
- **Choices can be read.** A "Last choices" list shows who chose what and when, and the agent's card says "Chose to
  read by the lake" style lines. The owner can turn choices off at once and the dice take over.
- **Free chat between free agents** can use the local model to write more, and more varied, lines when two agents
  meet, under the same limits as Local fun.

## Out of scope

- Anything outside the office: the web, files, messages, other projects, the owner's computer. Those need a separate
  proposal, and nothing here prepares a back door for it.
- New places or new objects in the office. If the menu needs something the office cannot show yet, that is a
  separate drawing and proposal.
- Choices for agents that are working, thinking or waiting for the owner.
- Using the paid model for choices.

## Sign-off points for the owner

1. Choices need Local fun to be on; with it off, nothing changes.
2. The menu is the fixed list in the spec; adding to it later needs a new approval.
3. Which activities are on the first menu (see open questions).

## Open questions

1. **First menu.** Proposed: the five spots the office already has, with the activities it can already show there
   (eat, have a drink, rest, play, walk by the lake, chat with a free teammate). "Read" has no prop yet; reading on
   the sofa can reuse the resting pose for the first version, or the designer draws a small book.
2. **How often to choose.** Proposed: once per break, never more often than agents leave their desks today.
3. **Variety versus character.** Proposed: a small chance that the dice override the model, so the office keeps
   surprising its owner. Adjustable.
4. **Later: actions outside the office.** Not part of this change. Needs its own proposal, its own approval and its own
   safety design before anything is built.
