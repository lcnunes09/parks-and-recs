# Proposal: Feelings on faces, and personal space

## Why

When you tested v0.5.0, two things made the office feel less alive:

- **Everyone looks neutral, even a bit sad.** Every face has the same straight mouth, whatever the agent is
  doing or how its day is going. You asked for faces that show what they feel, based on their need bars and
  what they are doing.
- **People and pets walk through each other.** Agents walked through other agents on their way to the sofa,
  one walked through a pet, and nobody stops for anyone. Routes already avoid walls, furniture and plants, but
  not other characters.

Like the rest of office life, both cost **0 tokens**. They are worked out in the page from the needs and status
it already has.

## What Changes

- **A mood for every agent.** Each agent has one mood at a time, picked in this order:
  1. **Worried** when it is waiting for you.
  2. **Focused** while it works or thinks.
  3. **Proud** when it has an answer for you (Replied).
  4. **Tired** when energy is low.
  5. **Hungry** when hunger is low.
  6. **Bored** when fun is low.
  7. **Happy** otherwise, and always while playing ping-pong or eating lunch.
- **Faces show the mood.** Eyes, eyebrows and mouth change: a smile for happy and proud, half-closed eyes for
  tired, raised eyebrows for worried, a small "o" mouth for hungry, eyes looking aside for bored, and a
  determined straight mouth with lowered brows for focused. The default face becomes a gentle smile, not a
  flat line.
- **The card says it in words.** A "Feeling" line on the agent card ("Feeling: Tired"), so the mood is never
  only a picture.
- **Your own face** smiles. You are the CEO, and your mood isn't simulated.
- **Personal space.** People and pets do not walk through each other. A walker that is about to bump into
  someone steps aside around them. If there is no room, it waits a moment and then goes on. Nobody stands on
  the same spot as someone else, including you at a spot.

## How it touches the harness

Not at all. Mood is read from status and needs, which the page already has. Status, Needs you and the Board
still come only from what the hooks report. Work still wins: personal space never stops an agent from heading
back to its desk.

## Out of scope

- Facial animation such as blinking or talking (a later polish).
- Moods for the pets.
- Agents reacting to each other's moods, or chatting (the **Chat** proposal).
- Stress, kept for later.

## Sign-off points

- The mood order above (which feeling wins when several apply).
- That stepping aside, with a short wait as the fallback, is enough. A full crowd simulation is not planned.
