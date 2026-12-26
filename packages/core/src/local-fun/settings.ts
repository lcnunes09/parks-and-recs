/** How the local model works with the paid one: write when the paid one cannot, or instead of it. */
export type LocalMode = "backup" | "replace";

/** The owner's choices for Local fun on one computer. Off until they turn it on. */
export interface LocalFunSettings {
  readonly on: boolean;
  readonly mode: LocalMode;
  /** Free-time choices (local-free-time-choices): only meaningful while `on`. */
  readonly choices: boolean;
  /** Whether open requests count in Needs you on this computer. Off by default; only meaningful while `choices`. */
  readonly countRequests: boolean;
}

export const DEFAULT_LOCAL_FUN: LocalFunSettings = {
  on: false,
  mode: "backup",
  choices: false,
  countRequests: false,
};

/** Reads stored settings; anything unexpected falls back to the safe value (off). */
export function parseLocalFun(stored: unknown): LocalFunSettings {
  if (typeof stored !== "object" || stored === null) return DEFAULT_LOCAL_FUN;
  const value = stored as Record<string, unknown>;
  const on = value.on === true;
  const choices = on && value.choices === true;
  return {
    on,
    mode: value.mode === "replace" ? "replace" : "backup",
    choices,
    countRequests: choices && value.countRequests === true,
  };
}

/** What a check of the local service found. `refused` means the address was not on this computer. */
export type Probe =
  | { readonly state: "ready" }
  | { readonly state: "down" }
  | { readonly state: "model_missing"; readonly model: string }
  | { readonly state: "refused" };

/** Why a service that answers still cannot be used for now: calls ran out of time, or answers were no use. */
export type Trouble = "slow" | "unusable";

export type ChipState = "off" | "ready" | "writing" | "unavailable";

/** The chip's one word. Pure, so the page and the tests agree on it. */
export function chipState(facts: {
  readonly on: boolean;
  readonly probe: Probe | undefined;
  readonly writing: boolean;
  readonly trouble?: Trouble | undefined;
}): ChipState {
  if (!facts.on) return "off";
  if (facts.probe?.state !== "ready" || facts.trouble !== undefined) return "unavailable";
  return facts.writing ? "writing" : "ready";
}
