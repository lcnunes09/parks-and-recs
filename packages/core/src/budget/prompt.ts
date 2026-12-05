/**
 * What the model may see, and nothing more. Prompts are built only from office facts: roster names, jobs and
 * roles, the place, moods, the time of day, lines already said, and for reflections the day's counts. Project
 * names become a count and tool names are checked plain words, so the hooks' allow-list promise holds end to end.
 */

export interface Persona {
  readonly name: string;
  readonly title: string;
  readonly role?: string | undefined;
}

export type DayPart = "morning" | "lunch" | "afternoon" | "evening";

export interface SaidLine {
  readonly speaker: string;
  readonly text: string;
}

export interface BanterFacts {
  readonly speakers: readonly (Persona & { readonly mood: string })[];
  /** The spot's label, such as "café". */
  readonly place: string;
  readonly part: DayPart;
  readonly said: readonly SaidLine[];
}

export interface ReflectionFacts {
  readonly agent: Persona;
  readonly turns: number;
  /** Tool names only, at most five. */
  readonly tools: readonly string[];
  /** How many projects, never which. */
  readonly projects: number;
  readonly minutesWorked: number;
}

export interface SpeechFacts {
  readonly agent: Persona;
  readonly turns: number;
}

export interface Prompt {
  readonly system: string;
  readonly user: string;
}

const MAX_TOOLS = 5;
const TOOL_NAME = /^[A-Za-z0-9_]{1,64}$/;

/** The longest line a banter speaker may say, and a reflection. */
export const BANTER_CHARS = 80;
export const REFLECTION_CHARS = 160;

const VOICE =
  "You write lines for the characters of a cozy office game. They are friendly AI agents with personal names. " +
  "Keep it light, kind and playful. Never mention code, files, commands, projects, customers or any real work item. " +
  "Each line is one sentence with no line breaks.";

/** Builds a reflection's facts from the day's counts: projects become a number, tools are capped and checked. */
export function reflectionFacts(
  agent: Persona,
  day: {
    readonly turns: number;
    readonly tools: readonly string[];
    readonly projects: readonly string[];
    readonly minutesWorked: number;
  },
): ReflectionFacts {
  return {
    agent,
    turns: day.turns,
    tools: day.tools.filter((tool) => TOOL_NAME.test(tool)).slice(0, MAX_TOOLS),
    projects: new Set(day.projects).size,
    minutesWorked: day.minutesWorked,
  };
}

const who = (p: Persona) =>
  `${p.name} (${p.title}${p.role === undefined ? "" : `, ${p.role.toLowerCase()}`})`;
const plural = (n: number, word: string) => `${String(n)} ${word}${n === 1 ? "" : "s"}`;
const duration = (minutes: number) =>
  minutes < 60
    ? `${String(minutes)} min`
    : `${String(Math.floor(minutes / 60))} h ${String(minutes % 60)} min`;

export function banterPrompt(facts: BanterFacts): Prompt {
  const speakers = facts.speakers.map((s) => `${who(s)}, feeling ${s.mood}`).join("; ");
  const said = facts.said.map((line) => `${line.speaker}: ${line.text}`).join("\n");
  return {
    system:
      `${VOICE} Write 2 to 4 lines of chat, at most ${String(BANTER_CHARS)} characters each, taking turns. ` +
      "Each line answers the one before it, like a real conversation.",
    user:
      `Speakers: ${speakers}. They are at the ${facts.place} in the ${facts.part}.` +
      (said === ""
        ? "\nWrite their small talk."
        : `\nAlready said:\n${said}\nWrite the replies that follow, starting with an answer to the last line.`) +
      " Use only the speakers' names as speaker.",
  };
}

export function reflectionPrompt(facts: ReflectionFacts): Prompt {
  const tools = facts.tools.length === 0 ? "no tools" : `tools ${facts.tools.join(", ")}`;
  return {
    system: `${VOICE} Write one evening thought of at most ${String(REFLECTION_CHARS)} characters, in the first person.`,
    user:
      `${who(facts.agent)} finished ${plural(facts.turns, "turn")}, used ${tools}, ` +
      `worked on ${plural(facts.projects, "project")} for ${duration(facts.minutesWorked)} today. ` +
      `Write ${facts.agent.name}'s thought about the day.`,
  };
}

export function speechPrompt(facts: SpeechFacts): Prompt {
  return {
    system: `${VOICE} Write one short thank-you line of at most ${String(BANTER_CHARS)} characters.`,
    user:
      `${who(facts.agent)} is Agent of the Week after finishing ${plural(facts.turns, "turn")}. ` +
      `Write ${facts.agent.name}'s thank-you to the team.`,
  };
}
