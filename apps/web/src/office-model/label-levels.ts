/**
 * How much of a name tag the office draws when many people are on screen (spec: bigger-office, "Labels").
 * Pure numbers and words, no 3D: the scene asks what to draw and the answer is the same on every computer.
 *
 * Four levels, from how many tags are on screen: full (8 or fewer), name (9 to 16), ring (17 to 40: a coloured
 * ring on the floor and no words) and crowd (41 and over: plain figures, with counts on chips instead).
 */
export type LabelLevel = "full" | "name" | "ring" | "crowd";

/** The boundaries, a display choice and never a limit on people. */
export const LEVEL_BOUNDS = { full: 8, name: 16, ring: 40 } as const;

/** A count must stay on the far side of a boundary this long before the level changes (no flicker while panning). */
export const LEVEL_HOLD_MS = 2_000;

export function levelForCount(visible: number): LabelLevel {
  if (visible <= LEVEL_BOUNDS.full) return "full";
  if (visible <= LEVEL_BOUNDS.name) return "name";
  if (visible <= LEVEL_BOUNDS.ring) return "ring";
  return "crowd";
}

/** The level in force, and the level the count is heading for with the time it first asked for it. */
export interface LevelHold {
  readonly level: LabelLevel;
  readonly pending?: { readonly level: LabelLevel; readonly since: number };
}

/**
 * Pure: call with each new count and the time. The timer lives at the edge (the web layer); this only decides.
 * A level applies once the count has asked for it, without a break, for `LEVEL_HOLD_MS`.
 */
export function holdLevel(hold: LevelHold, visible: number, now: number, holdMs = LEVEL_HOLD_MS): LevelHold {
  const wanted = levelForCount(visible);
  if (wanted === hold.level) return { level: hold.level };
  const since = hold.pending?.level === wanted ? hold.pending.since : now;
  if (now - since >= holdMs) return { level: wanted };
  return { level: hold.level, pending: { level: wanted, since } };
}

/** What the scene knows about one person on screen. */
export interface TagPerson {
  readonly id: string;
  /** The place id (`pod:builder:0`, `hires:1`, `home`). */
  readonly place: string;
  /** Words for the place, such as "Builder pod 1". */
  readonly placeName: string;
  /** What a chip counts: "Builders", or "Hires" because hires are not one role. */
  readonly group: string;
  readonly needsYou: boolean;
  readonly picked: boolean;
  readonly project?: string;
  readonly cloud?: string;
}

export type TagDraw = "full" | "name" | "ring" | "none";

export interface PlannedTag {
  readonly id: string;
  readonly draw: TagDraw;
  readonly showProject: boolean;
  readonly showCloud: boolean;
}

export interface CrowdChip {
  readonly place: string;
  readonly group: string;
  readonly count: number;
  readonly words: string;
  /** For screen readers: the names exist in the page's text even when they are not drawn. */
  readonly accessibleName: string;
}

export interface TagPlan {
  readonly people: readonly PlannedTag[];
  readonly chips: readonly CrowdChip[];
}

/**
 * The value most people hold, when more than half of those who have one hold it; otherwise nothing, so every
 * different value is shown. Without a majority no value is "the people around".
 */
function majorityOf(values: readonly (string | undefined)[]): string | undefined {
  const present = values.filter((value): value is string => value !== undefined);
  const counts = new Map<string, number>();
  for (const value of present) counts.set(value, (counts.get(value) ?? 0) + 1);
  for (const [value, count] of counts) if (count * 2 > present.length) return value;
  return undefined;
}

const differs = (value: string | undefined, majority: string | undefined): boolean =>
  value !== undefined && value !== majority;

/**
 * Crowd chips: how many of each group stand in each place. A chip appears only for two or more, in the order
 * the places first appear. Pure, so the chip text and its accessible name are the same everywhere.
 */
export function chipsFor(people: readonly TagPerson[]): CrowdChip[] {
  const counts = new Map<string, { person: TagPerson; count: number }>();
  for (const person of people) {
    const key = `${person.place}\u0000${person.group}`;
    const found = counts.get(key);
    if (found === undefined) counts.set(key, { person, count: 1 });
    else found.count += 1;
  }
  return [...counts.values()]
    .filter(({ count }) => count >= 2)
    .map(({ person, count }) => ({
      place: person.place,
      group: person.group,
      count,
      words: `${person.group} ${String(count)}`,
      accessibleName: `${String(count)} ${person.group} in ${person.placeName}`,
    }));
}

// A Map, not an object lookup, so a level can only ever be one of the four.
const LEVEL_DRAW: ReadonlyMap<LabelLevel, TagDraw> = new Map<LabelLevel, TagDraw>([
  ["full", "full"],
  ["name", "name"],
  ["ring", "ring"],
  ["crowd", "none"],
]);

/**
 * What to draw for each person at a level. People who need the owner and the picked teammate always get a full
 * tag. Project and cloud words show only where they differ from the people around. Chips come with the ring and
 * crowd levels. The same people in any order give the same answer.
 */
export function tagPlan(people: readonly TagPerson[], level: LabelLevel): TagPlan {
  const project = majorityOf(people.map((person) => person.project));
  const cloud = majorityOf(people.map((person) => person.cloud));
  return {
    people: people.map((person) => ({
      id: person.id,
      draw: person.needsYou || person.picked ? "full" : (LEVEL_DRAW.get(level) ?? "none"),
      showProject: differs(person.project, project),
      showCloud: differs(person.cloud, cloud),
    })),
    chips: level === "ring" || level === "crowd" ? chipsFor(people) : [],
  };
}
