import { ACCESSORIES, HAIR_STYLES, type AgentLook } from "@parks-and-recs/core";

/** A look with every part filled in, ready to draw. */
export interface FullLook {
  readonly skin: string;
  readonly hair: string;
  readonly style: (typeof HAIR_STYLES)[number];
  readonly accessory: (typeof ACCESSORIES)[number];
  readonly shirt: string;
}

/** You, the CEO: the owner's own look (she has long dark hair). Used in the room and the team list. */
export const CEO_LOOK: FullLook = {
  skin: "#e8b896",
  hair: "#2b1d14",
  style: "long",
  accessory: "none",
  shirt: "#1f2a24",
};

const SKINS = ["#f6d2b5", "#e8b896", "#c98e66", "#a86b45", "#7a4a2c", "#5a3520"] as const;
const HAIRS = ["#2b1d14", "#5b3a22", "#8a5a2b", "#d8b26a", "#b4472d", "#3c3c46", "#e4e0da"] as const;
const SHIRTS = ["#2e9a95", "#3a7d44", "#e07a3f", "#4f6fb3", "#c4566a", "#8a63d2", "#d6a326"] as const;

/** FNV-1a: a tiny, well-known hash. Same name in, same number out, on every computer. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function pick<T>(list: readonly T[], seed: number): T {
  // The lists above are never empty, so the index is always in range.
  return list[seed % list.length] as T;
}

/** A look picked from the agent's name, so an agent with no look set still looks the same every time. */
export function defaultLook(agentId: string): FullLook {
  const seed = hash(agentId);
  return {
    skin: pick(SKINS, seed),
    hair: pick(HAIRS, seed >>> 3),
    style: pick(HAIR_STYLES, seed >>> 6),
    // Most agents go without an accessory, so the ones who have one stand out.
    accessory: seed % 3 === 0 ? pick(ACCESSORIES, seed >>> 9) : "none",
    shirt: pick(SHIRTS, seed >>> 12),
  };
}

/** Accepts a value only if it is in the list: the page draws nothing it does not know, whatever arrives. */
function oneOf<T extends string>(list: readonly T[], value: string | undefined): T | undefined {
  return list.find((item) => item === value);
}

const isColour = (value: string | undefined): value is string =>
  value !== undefined && /^#[0-9a-fA-F]{6}$/.test(value);

/** The roster's look where set, the name-based default for anything left out. */
export function lookFor(member: { readonly agentId: string; readonly look?: AgentLook }): FullLook {
  const base = defaultLook(member.agentId);
  const set = member.look ?? {};
  return {
    skin: isColour(set.skin) ? set.skin : base.skin,
    hair: isColour(set.hair) ? set.hair : base.hair,
    style: oneOf(HAIR_STYLES, set.style) ?? base.style,
    accessory: oneOf(ACCESSORIES, set.accessory) ?? base.accessory,
    shirt: isColour(set.shirt) ? set.shirt : base.shirt,
  };
}
