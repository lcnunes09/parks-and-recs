/**
 * What one computer's office shares about life with your other computers through the relay (continuous-office,
 * "The same day on every computer"): your walks and the fun-token lines its model wrote. Work states are not here;
 * they travel as ordinary work notes. Every office, and the relay itself, checks a note with these same rules, so a
 * note that a relay or another computer got wrong is simply dropped (fail closed).
 */
import { BANTER_LINES, checkLines, INVITE_LINE } from "../budget/lines.ts";
import { CEO_VISITS, type CeoPlace } from "./ceo.ts";
import type { LifeInput } from "./day-run.ts";
import type { Point } from "./paths.ts";
import { SPOTS, type SpotId } from "./spots.ts";

/** Where a walk goes: a point on the floor, or one of your places. */
export type WalkTo = { readonly to: Point } | { readonly place: CeoPlace };

/** The life inputs one computer shares; status changes are worked out from work notes instead. */
export type SharedLifeInput = Extract<LifeInput, { kind: "walk" | "lines" | "invite" }>;

/** How far from the middle of the office a walk may aim: the grounds, with room to spare. */
const FARTHEST = 100;
/** Ids such as `walk:Ahsoka:12` or `lines:cafe:1765000000000`: plain characters, the same on every computer. */
const NOTE_ID = /^[\w:.-]{1,80}$/;
/** Agent ids, as on the roster. */
const SPEAKER = /^[\w-]{1,40}$/;

const onTheGrounds = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= FARTHEST;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Two plain numbers on the grounds, or a known place name; anything else is not a walk. */
export function checkWalk(value: Record<string, unknown>): WalkTo | undefined {
  const { to, place } = value;
  if (typeof place === "string")
    return Object.hasOwn(CEO_VISITS, place) ? { place: place as CeoPlace } : undefined;
  if (!isRecord(to)) return undefined;
  const { x, z } = to;
  return onTheGrounds(x) && onTheGrounds(z) ? { to: { x, z } } : undefined;
}

const isSpot = (value: unknown): value is SpotId => SPOTS.some((spot) => spot.id === value);

/** The speakers a list of lines names, when each one looks like an agent id. */
function speakersOf(lines: readonly unknown[]): string[] | undefined {
  const speakers = lines.map((line) => (isRecord(line) ? line.speaker : undefined));
  return speakers.every((speaker) => typeof speaker === "string" && SPEAKER.test(speaker))
    ? (speakers as string[])
    : undefined;
}

/**
 * A shared life note checked and rebuilt from the fields it knows, or undefined. Lines get the same checks as the
 * model's own answer on this computer (count, length, one line, nothing that looks like a secret). Whether the
 * speakers are really in that meeting can only be checked by an office, which knows who is there.
 */
export function parseLifeNote(raw: unknown): SharedLifeInput | undefined {
  if (!isRecord(raw)) return undefined;
  const { kind, at, id } = raw;
  if (!Number.isSafeInteger(at) || (at as number) < 0) return undefined;
  if (typeof id !== "string" || !NOTE_ID.test(id)) return undefined;
  const base = { at: at as number, id };

  if (kind === "walk") {
    const walk = checkWalk(raw);
    return walk === undefined ? undefined : { ...base, kind, ...walk };
  }
  if (kind === "lines") {
    const { spot, lines } = raw;
    if (!isSpot(spot) || !Array.isArray(lines)) return undefined;
    const speakers = speakersOf(lines);
    const checked = speakers && checkLines(lines, speakers, BANTER_LINES);
    return checked === undefined ? undefined : { ...base, kind, spot, lines: checked };
  }
  if (kind === "invite") {
    const { speaker } = raw;
    if (typeof speaker !== "string" || !SPEAKER.test(speaker)) return undefined;
    const [line] = checkLines([{ speaker, text: raw.text }], [speaker], INVITE_LINE) ?? [];
    return line === undefined ? undefined : { ...base, kind, speaker, text: line.text };
  }
  return undefined;
}
