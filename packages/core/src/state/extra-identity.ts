import type { AgentLook } from "./ports.ts";

/**
 * Who an extra teammate is, decided in one place. The seating, the Threads panel, Chat, the cards and the Teammates
 * view all ask these functions, so they cannot disagree. Everything here depends on the extra's id alone, so a
 * Chat line from an extra who has already left can still show the right name and face.
 */

/** Extra teammates' ids start like this, so they can never clash with a roster id. */
export const EXTRA_PREFIX = "extra:";

/** Spare names for extras. Never a roster name (the seating skips those), then numbered ("Nova 2"). */
export const EXTRA_NAMES = [
  "Nova",
  "Milo",
  "Ada",
  "Theo",
  "Lux",
  "Kai",
  "Bea",
  "Zara",
  "Hugo",
  "Mira",
  "Finn",
  "Noor",
  "Oscar",
  "Tess",
  "Rafa",
  "Yara",
  "Cass",
  "Dante",
  "Esme",
  "Ravi",
] as const;

export const extraIdFor = (name: string): string =>
  `${EXTRA_PREFIX}${name.toLowerCase().replaceAll(" ", "-")}`;

/** "extra:nova-2" as "Nova 2"; nothing for an id that is not an extra's. */
export function extraNameFromId(agentId: string): string | undefined {
  if (!agentId.startsWith(EXTRA_PREFIX)) return undefined;
  const words = agentId
    .slice(EXTRA_PREFIX.length)
    .split("-")
    .filter((word) => word !== "");
  if (words.length === 0) return undefined;
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

/** The role in small print for an extra: "Extra Builder". With no role known: "Extra, role not known". */
export function extraRoleLabel(roleName: string | undefined): string {
  return roleName === undefined ? "Extra, role not known" : `Extra ${roleName}`;
}

const SKINS = ["#f1c9a5", "#c68b5e", "#8d5a3b", "#e8b48a", "#a8714a", "#f6d2b5"];
const HAIRS = ["#2a2320", "#7a4b2a", "#d8b26a", "#1e1a18", "#8a5a3a", "#5a3a28"];
const STYLES = ["short", "long", "bun", "pony", "afro"] as const;
const ACCESSORIES = ["none", "glasses", "headphones", "beanie"] as const;
const SHIRTS = ["#5d6f80", "#c4573f", "#8a62b8", "#3f7cc4", "#2e9a95", "#d08a2c", "#6a9e48", "#b84a78"];
const DESK = [
  "mug",
  "plant",
  "cactus",
  "photo",
  "frame",
  "books",
  "lamp",
  "figure",
  "palette",
  "flag",
] as const;

/** FNV-1a: a small, fixed hash, so the same text always gives the same number on every computer. */
export function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value;
}

/** One choice from a table, steered by a different slice of the hash for each table. */
function pick<T>(table: readonly T[], seed: number, slice: number): T {
  return table[Math.floor(seed / 7 ** slice) % table.length] as T;
}

/** An extra's look: fixed for their name, so the Chat, the panel and the room always draw the same person. */
export function extraLookFor(agentId: string): AgentLook {
  const seed = hash(agentId);
  return {
    skin: pick(SKINS, seed, 0),
    hair: pick(HAIRS, seed, 1),
    style: pick(STYLES, seed, 2),
    accessory: pick(ACCESSORIES, seed, 3),
    shirt: pick(SHIRTS, seed, 4),
  };
}

/** Up to three personal items for an extra's desk, fixed for their name. */
export function extraDesk(agentId: string): readonly string[] {
  const seed = hash(agentId);
  return [pick(DESK, seed, 5), pick(DESK, seed, 6), pick(DESK, seed, 7)].filter(
    (item, index, all) => all.indexOf(item) === index,
  );
}
