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

/** One option in a "Your look" list: the value drawn, and the word you read. */
export interface Choice<T extends string = string> {
  readonly value: T;
  readonly label: string;
}

const SKIN_CHOICES: readonly Choice[] = [
  { value: "#f6d2b5", label: "Light" },
  { value: "#e8b896", label: "Light medium" },
  { value: "#c98e66", label: "Medium" },
  { value: "#a86b45", label: "Tan" },
  { value: "#7a4a2c", label: "Brown" },
  { value: "#5a3520", label: "Deep brown" },
];
const HAIR_CHOICES: readonly Choice[] = [
  { value: "#2b1d14", label: "Black" },
  { value: "#5b3a22", label: "Dark brown" },
  { value: "#8a5a2b", label: "Brown" },
  { value: "#d8b26a", label: "Blonde" },
  { value: "#b4472d", label: "Red" },
  { value: "#3c3c46", label: "Charcoal" },
  { value: "#e4e0da", label: "Silver" },
];
const SHIRT_CHOICES: readonly Choice[] = [
  { value: "#2e9a95", label: "Teal" },
  { value: "#3a7d44", label: "Green" },
  { value: "#e07a3f", label: "Orange" },
  { value: "#4f6fb3", label: "Blue" },
  { value: "#c4566a", label: "Rose" },
  { value: "#8a63d2", label: "Purple" },
  { value: "#d6a326", label: "Gold" },
];

// The agents' default looks pick from these lists by position, so their order must not change.
const SKINS = SKIN_CHOICES.map((c) => c.value);
const HAIRS = HAIR_CHOICES.map((c) => c.value);
const SHIRTS = SHIRT_CHOICES.map((c) => c.value);

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * Everything you can choose for your own look: the agents' own choices, plus your default dark shirt. One
 * table for the "Your look" selects and for checking a stored look (Open/Closed: a new colour is a new row).
 */
export const LOOK_CHOICES = {
  style: HAIR_STYLES.map((value) => ({ value, label: capital(value) })),
  hair: HAIR_CHOICES,
  skin: SKIN_CHOICES,
  shirt: [{ value: "#1f2a24", label: "Forest" }, ...SHIRT_CHOICES],
  accessory: ACCESSORIES.map((value) => ({ value, label: value === "none" ? "None" : capital(value) })),
} as const satisfies Readonly<Record<keyof FullLook, readonly Choice[]>>;

/**
 * A look read from somewhere untrusted (your browser's storage): each field must be one of the choices
 * above, otherwise `fallback`'s field is kept. Nothing else is ever drawn.
 */
export function checkedLook(raw: unknown, fallback: FullLook): FullLook {
  const field = (name: keyof FullLook): string | undefined => {
    if (typeof raw !== "object" || raw === null || !(name in raw)) return undefined;
    const value: unknown = Reflect.get(raw, name);
    return typeof value === "string" ? value : undefined;
  };
  const allowed = <T extends string>(list: readonly Choice<T>[], value: string | undefined) =>
    list.find((choice) => choice.value === value)?.value;
  return {
    skin: allowed(LOOK_CHOICES.skin, field("skin")) ?? fallback.skin,
    hair: allowed(LOOK_CHOICES.hair, field("hair")) ?? fallback.hair,
    style: allowed(LOOK_CHOICES.style, field("style")) ?? fallback.style,
    accessory: allowed(LOOK_CHOICES.accessory, field("accessory")) ?? fallback.accessory,
    shirt: allowed(LOOK_CHOICES.shirt, field("shirt")) ?? fallback.shirt,
  };
}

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
