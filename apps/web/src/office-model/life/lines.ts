import type { Mood } from "./mood.ts";
import type { SpotId } from "./spots.ts";

/**
 * What free agents say to each other: plain data, so adding a line is one more string (Open/Closed). Lines are
 * short (at most 60 characters), in the agents' plain, friendly voice, and never about real work. 0 tokens.
 */
export const SPOT_LINES: ReadonlyMap<SpotId, readonly string[]> = new Map<SpotId, readonly string[]>([
  [
    "cafe",
    [
      "This coffee is doing its job.",
      "Oat milk or regular today?",
      "I think the machine likes you more.",
      "One more cup and I can see sounds.",
      "Is it just me, or is this a strong brew?",
      "Best seat in the house, right here.",
      "I could smell the beans from my desk.",
      "Let's never fix that squeaky chair.",
      "A quiet cup before the next thing.",
      "Who keeps buying the vanilla syrup?",
    ],
  ],
  [
    "sofa",
    [
      "This sofa is the best hire we made.",
      "Five minutes. Maybe ten.",
      "Wake me if anything exciting happens.",
      "I'm not napping, I'm resting my eyes.",
      "These cushions have seen things.",
      "The light in here is so nice today.",
      "Scoot over, there's room for two.",
      "I could stay here all afternoon.",
      "Did someone move the blanket?",
      "Peak comfort, honestly.",
    ],
  ],
  [
    "games",
    [
      "Best of three?",
      "That serve was not fair.",
      "I'm warming up, that one didn't count.",
      "Your backhand got better.",
      "Loser buys the next coffee.",
      "Okay, okay, rematch.",
      "Did that hit the edge? It hit the edge.",
      "I've been practising at lunch.",
      "Nice shot. Annoying, but nice.",
      "Keep score, I'll lose track.",
    ],
  ],
  [
    "park",
    [
      "The ducks are out today.",
      "Fresh air beats a second coffee.",
      "Look how still the lake is.",
      "I love the sound of the trees here.",
      "Someone should name that heron.",
      "Let's walk the long way back.",
      "It smells like rain, in a good way.",
      "This bench has the best view.",
      "The trees changed colour this week.",
      "I'd work out here if I could.",
    ],
  ],
  [
    "lunch",
    [
      "What did you bring today?",
      "This ramen is a hug in a bowl.",
      "Swap you half a sandwich?",
      "I always order the same thing.",
      "Lunch is the best meeting of the day.",
      "No talking about work at the table.",
      "Is there any hot sauce left?",
      "That smells amazing.",
      "I'm saving dessert for later.",
      "Same time tomorrow?",
    ],
  ],
]);

export const MOOD_LINES: ReadonlyMap<Mood, readonly string[]> = new Map<Mood, readonly string[]>([
  ["worried", ["I keep thinking I forgot something.", "Just a little on edge today."]],
  ["focused", ["My head's still half in the last task.", "Give me a sec, still thinking."]],
  ["proud", ["That last bit went really well.", "I'm pleased with how today's going."]],
  ["tired", ["I could use a long nap.", "Is it home time yet?", "My eyes are so heavy."]],
  ["hungry", ["Is anyone else starving?", "I can hear my stomach.", "Snacks. I need snacks."]],
  [
    "bored",
    ["Anything fun happening today?", "I need something new to do.", "Tell me something interesting."],
  ],
  ["happy", ["What a nice day.", "I'm in a really good mood.", "Love this team, honestly."]],
]);

export type DayPart = "morning" | "lunch" | "evening";

export const DAY_LINES: ReadonlyMap<DayPart, readonly string[]> = new Map<DayPart, readonly string[]>([
  ["morning", ["Morning! Sleep well?", "First coffee of the day, the best one."]],
  ["lunch", ["Is it lunch already?", "Lunch rush, here we go."]],
  ["evening", ["Long day. Good day, though.", "Almost time to head home."]],
]);

/** The part of the day, from the minute of the local day (735 is 12:15). Afternoons have no lines of their own. */
export function dayPart(minute: number): DayPart | undefined {
  if (minute < 12 * 60) return "morning";
  if (minute < 13 * 60 + 30) return "lunch";
  if (minute >= 17 * 60) return "evening";
  return undefined;
}
