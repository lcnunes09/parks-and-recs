import { categoryOf, type Category } from "./categories.ts";
import { FREE_TIME } from "./config.ts";
import { normaliseLabel } from "./diary.ts";
import { parseWish, screenWish } from "./wish.ts";

/** Something an agent feels like having or doing, in its own words. Kept in the office, never carried out. */
export interface Want {
  readonly id: string;
  readonly agent: string;
  readonly text: string;
  readonly category: Category;
  readonly createdAt: number;
  /** The last time the agent said it again. */
  readonly lastMentionAt: number;
  readonly closedAt?: number;
}

export const isOpen = (want: Want): boolean => want.closedAt === undefined;
export const openWantsOf = (wants: readonly Want[], agent: string): Want[] =>
  wants.filter((want) => want.agent === agent && isOpen(want));

/**
 * Keeps a want. Text that is unsuitable, reaches outside the office or is empty is not kept (outside things are
 * requests, not wants). Saying the same want again refreshes it; a fourth open want is not kept.
 */
export function addWant(
  wants: readonly Want[],
  agent: string,
  text: string,
  now: number,
  newId: () => string,
): readonly Want[] {
  const clean = parseWish(text);
  if (clean === undefined || screenWish(clean) !== "ok") return wants;
  const key = normaliseLabel(clean);
  const same = openWantsOf(wants, agent).find((want) => normaliseLabel(want.text) === key);
  if (same) return wants.map((want) => (want === same ? { ...want, lastMentionAt: now } : want));
  if (openWantsOf(wants, agent).length >= FREE_TIME.openWants) return wants;
  return [
    ...wants,
    { id: newId(), agent, text: clean, category: categoryOf(clean), createdAt: now, lastMentionAt: now },
  ];
}

/** An agent did something of this category, so its open wants of that category are met. */
export function closeMetWants(
  wants: readonly Want[],
  agent: string,
  category: Category,
  now: number,
): readonly Want[] {
  if (category === "other") return wants;
  return wants.map((want) =>
    want.agent === agent && isOpen(want) && want.category === category ? { ...want, closedAt: now } : want,
  );
}

/** Wants nobody mentioned for 90 minutes are let go. */
export function expireWants(wants: readonly Want[], now: number): readonly Want[] {
  return wants.map((want) =>
    isOpen(want) && now - want.lastMentionAt > FREE_TIME.wantQuietMs ? { ...want, closedAt: now } : want,
  );
}

/** Clearing an agent's diary also lets its wants go. */
export const closeAllWants = (wants: readonly Want[], agent: string, now: number): readonly Want[] =>
  wants.map((want) => (want.agent === agent && isOpen(want) ? { ...want, closedAt: now } : want));

/**
 * What free agent `forAgent` is told about its free teammates' wants: names and text only, at most three. Only
 * agents in `free` (id → roster name) are included, so working agents' wants stay private.
 */
export function sharedWants(
  wants: readonly Want[],
  forAgent: string,
  free: ReadonlyMap<string, string>,
): { readonly name: string; readonly text: string }[] {
  return wants
    .filter((want) => isOpen(want) && want.agent !== forAgent && free.has(want.agent))
    .sort((a, b) => b.lastMentionAt - a.lastMentionAt)
    .slice(0, FREE_TIME.sharedWants)
    .map((want) => ({ name: free.get(want.agent) ?? "", text: want.text }));
}
