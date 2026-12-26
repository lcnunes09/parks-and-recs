# Proposal: Agents do what they like in their free time

## Why

Today a free agent picks where to go with weighted dice: its needs make some spots more likely, and some chance
keeps it from looking scripted. It works, but every agent follows the same kind of rule, and the list of things
they can do was written by us. With a free local model (see `local-fun-writer`), a free agent can instead say, in
its own words and in its own character, what it feels like doing, and the office shows that as well as it can.
There is no fixed menu of activities.

## What changes

- **A second switch, "Let agents do what they like in free time", that only works when Local fun is on.** It is
  off by default and separate from Local fun, so the owner can have written lines without free choices.
- **A free agent says what it wants to do.** When an agent is not working and is ready for a break, the local model
  is shown the agent's personality, needs, mood, the time of day and a short diary of what the agent has done
  lately. It answers with one short sentence of its own, such as "I want to feed the ducks by the lake" or "I
  want to do some stretching". Any activity is allowed.
- **The office decides how to show it, not the model.** The office reads the sentence and:
  1. walks the agent to the nearest place that fits (a café for a drink, the sofa corner for a rest, the game
     corner for a game, the lakeside park for a walk or fresh air, the lunch table for a meal, a free teammate for a
     chat);
  2. uses the matching movement or pose if the office has one (sitting, standing, playing);
  3. if nothing fits, shows a plain "doing something" pose in a free spot on the floor with a speech bubble that
     carries the agent's own words.
- **Agents remember.** An activity the office could not show before, or that an agent chooses again and again, is
  written in that agent's diary. The diary shapes later choices, so agents build habits and favourites. The owner
  can read it and clear it.
- **Agents have their own needs and share them.** Besides coffee, food and rest, an agent can have wants of its
  own ("I would like company for a walk"). It says them in its own words, the office keeps them as its open wants
  and tells free teammates about them, so agents can join, help or talk about it. The owner can read each agent's
  open wants on its card.
- **What the office cannot do becomes a request for the owner.** If a want is outside the office (see a real place,
  get a new tool, send something), the office files it as a request in the place where things wait for the owner.
  She can accept, decline or snooze it. Nothing is ever carried out: accepting only records her answer and tells the
  agent. The model never acts on a request.
- **The chat shows what they talk about.** When free agents meet and talk, the office chat shows short lines of what
  they said, marked as local, under tight limits so the chat stays calm.
- **Safety stays fixed.** What the model writes only plays out inside the office, as movement and a short line of
  text. It never reaches files, the internet, tools, other projects or the owner's computer. The local service has
  no internet and no folders. The office may soften or refuse anything it cannot show or should not show.
- **Work always wins.** An agent that starts working, or is called to work, stops its activity and goes to its
  desk. Needs still matter: an agent with a very low need is still sent where it helps.
- **Choices can be read.** A "Free-time log" shows who said what, how the office showed it and when, and the agent's
  card says what it is doing in one short line. The owner can turn the switch off at once and the usual dice take
  over.
- **Free chat between free agents** can use the local model for more, and more varied, lines under the same limits
  as Local fun.

## Out of scope

- Anything outside the office: the web, files, messages, other projects, the owner's computer. Those need a
  separate proposal, and nothing here prepares a back door for it.
- New places or new props in the office. When an activity needs one, the agent uses the generic pose; a new prop is
  a separate drawing and proposal.
- Free choices for agents that are working, thinking or waiting for the owner.
- Using the paid model for free choices.

## Sign-off points for the owner

1. Free choice needs Local fun to be on; with it off, nothing changes.
2. There is no fixed activity list. Safety is the fixed part: nothing leaves the office, and the office may refuse
   or soften what the model says.
3. What the office does with sentences it cannot show well (see open questions).
4. Requests are answers only: accept, decline or snooze never makes the office or any agent do anything. Doing
   something about a request is always the owner's own step.

## Open questions

1. **How often to choose.** Proposed: once per break, never more often than agents leave their desks today, with a
   short pause per agent between breaks and a daily cap in calls.
2. **Variety versus character.** Proposed: a small chance that the dice override the model so the office keeps
   surprising its owner. Adjustable.
3. **Speech bubbles for unknown activities.** Proposed: the agent's own words, up to 60 characters, in the usual
   bubble. Alternative: only a generic "doing something" bubble with no words.
4. **Diary across computers.** Proposed: the diary lives on the computer that runs the local model, because the
   choices are made there. Sharing it across the owner's computers can be a later proposal.
5. **Request lifetime.** Proposed: a request expires after 7 days unanswered, a snooze returns it once after a day,
   at most 3 requests per agent per day.
6. **Chat volume.** Proposed: at most 12 agent-to-agent lines per hour overall and 3 per pair, 100 characters each.
7. **Later: actions outside the office.** Not part of this change. Needs its own proposal, approval and safety design.
