/**
 * What the office window shows of the agent library (shared-agent-library): a small card per agent, and the whole
 * words of one agent when its pop-up opens. Plain data only; the server builds it and the web reads it.
 */

export type LibraryMark = "Default" | "Edited by you" | "From the retrospective";

export interface LibraryCard {
  readonly slug: string;
  readonly name: string;
  readonly short: string;
  readonly version: number;
  readonly mark: LibraryMark;
  /** Whether threads of every project can read the agent at the library address. */
  readonly shared: boolean;
  /** How many projects the agent is recommended for. */
  readonly recommended: number;
  /** The agent has shipped words, so "Use the default" makes sense for it. */
  readonly hasDefault: boolean;
  /** A newer shipped default exists (offered, never applied). */
  readonly newerDefault: boolean;
  /** A proposed new version from the retrospective waits (0 or 1). Never counted anywhere else. */
  readonly suggestions: number;
}

export interface LibraryDetail extends LibraryCard {
  readonly description: string;
  readonly rules: string;
  /** The model the agent names; absent when it uses the team default. */
  readonly model?: string;
  readonly tools: readonly string[];
  readonly projects: readonly string[];
  /** When this version was saved, in milliseconds since the epoch; absent for an untouched shipped default. */
  readonly changedAt?: number;
}

/** The mark the owner reads for where an agent's current words came from. */
export function markOf(source: string): LibraryMark {
  if (source === "Edited by you") return "Edited by you";
  if (source === "Default") return "Default";
  return "From the retrospective";
}

/** The address word for a new agent's name: lower-case letters, digits and single dashes; nothing when none is left. */
export function slugOfName(name: string): string | undefined {
  const slug = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 40)
    .replace(/-+$/, "");
  return slug === "" ? undefined : slug;
}

/** The models the editor offers: the ones the office allows without asking. One list, read by the page and the checks. */
export const LIBRARY_MODELS: readonly string[] = ["claude-sonnet-5-5", "claude-haiku-5-5"];

/** What the editor sends to save or create an agent. The office checks the words; only plain fields go through. */
export interface LibraryDraft {
  /** Only for a new agent: its address word is made from it. */
  readonly name?: string;
  readonly short: string;
  readonly description: string;
  readonly rules: string;
  readonly projects: readonly string[];
  readonly shared: boolean;
  readonly model?: string;
}

/** The office's answer to a save, a create or "Use the default", sent to the window that asked. */
export type LibraryResult =
  | {
      readonly action: "save" | "create" | "default" | "restore";
      readonly slug: string;
      readonly ok: true;
      readonly version: number;
      readonly changed: boolean;
    }
  | {
      readonly action: "save" | "create" | "default" | "restore";
      readonly slug: string;
      readonly ok: false;
      readonly errors: readonly { readonly field: string; readonly reason: string }[];
    };

/** One kept version of an agent, for History: what it said and where it came from. */
/** What the office tells a window about the shared library address (shared-agent-library). */
export type LibraryAddressView =
  | { readonly state: "ready"; readonly address: string }
  /** No computer key: nothing is shared, so there is no address. */
  | { readonly state: "needs-sharing" }
  /** The relay did not answer. */
  | { readonly state: "unavailable" };

export interface LibraryHistoryEntry {
  readonly version: number;
  /** "Default", "Edited by you", "Accepted from the retrospective" or "Restored from v2". */
  readonly label: string;
  readonly short: string;
  readonly rules: string;
  /** When it was saved, in milliseconds since the epoch. */
  readonly changedAt?: number;
  /** The shipped words themselves (not a copy the owner saved): restoring asks for them by this mark. */
  readonly shipped?: true;
}

/** The newest versions History lists. */
export const HISTORY_SHOWN = 20;
