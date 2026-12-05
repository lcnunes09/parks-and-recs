# Proposal: Hunger and the lunch rush

## Why

The plan you approved for the office had five needs: energy, hunger, thirst, social and fun, with hunger
added at your request and tied to a lunch rush. When office life was written up as a spec, it came out with
four (energy, coffee, fun and company). Coffee stands in for thirst and company for social, but hunger and the
lunch rush were left out, and that was not pointed out when you approved it. This change puts them back.

It also gives the office a rhythm through the day: around noon the room empties out towards lunch, which makes
the office feel lived in. Like the rest of office life, it costs **0 tokens**.

## What Changes

- **A fifth need, hunger.** Each agent gets hungry while it works, like its other needs, and the agent card
  shows a fifth bar, "Hunger".
- **A lunch table.** A picnic table in the lakeside park, with room for four. Eating there fills hunger.
- **Snacks at the café.** The café still fills coffee, and also fills hunger a little, like a snack.
- **The lunch rush.** From 12:00 to 1:30 PM on your computer's clock, agents get hungry much faster, so free
  agents head to the lunch table and the park fills up around noon. Outside those times, hunger works like the
  other needs.
- **Food bubbles.** An agent eating at the lunch table shows a small bubble with a sandwich, a bowl of ramen
  or sushi.
- **Work still wins.** An agent at lunch that starts working, or needs you, walks straight back to its desk,
  as with every other spot.

## How it touches the harness

Not at all. Lunch is one more free-time activity. A busy agent, one stopped at a gate, or one waiting for you
is still always at its desk, and status, Needs you and the Board still come only from what the hooks report.

## Out of scope

- Agents chatting over lunch (the **Chat** proposal).
- A kitchen, cooking, or food that runs out.
- Changing lunch times from the office. 12:00 to 1:30 PM is fixed for now.
- Stress, which appeared once as an example in the early plan. It can be its own small change later if you
  want it.

## Sign-off points

- This proposal (the owner approves the pull request before any code is written).
- No new libraries.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-life`: five needs instead of four, a lunch table, snacks at the café, the lunch rush and food
  bubbles; the agent card shows five bars.

## Impact

- The office page only: the needs, the spots table, the choice of spot, the agent card and the room's
  furniture. No server, hook or database change.
- The time of day is passed into office life, like the clock and the random numbers already are, so tests can
  set it to noon.
