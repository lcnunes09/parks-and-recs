/**
 * What the window knows about Local fun on this computer (local-fun-writer): the owner's switches, the chip and a
 * few numbers. Words and numbers only: never an address, a prompt or a line.
 */
export type LocalChip = "off" | "ready" | "writing" | "unavailable";
export type LocalMode = "backup" | "replace";
/** Why the chip says Not available, as far as the office can tell. */
export type LocalReason = "down" | "model_missing" | "refused" | "slow" | "unusable";

export interface LocalFunView {
  readonly on: boolean;
  readonly mode: LocalMode;
  /** The second switch: free-time choices (local-free-time-choices). */
  readonly choices: boolean;
  /** Whether open requests count in Needs you on this computer (off unless she turns it on). */
  readonly countRequests: boolean;
  readonly chip: LocalChip;
  readonly reason?: LocalReason | undefined;
  /** Lines written locally today. */
  readonly today: number;
  readonly cap: number;
  readonly model: string;
  /** When the service was last checked, in milliseconds; left out before the first check. */
  readonly checkedAt?: number | undefined;
}

/** What the window may change: the three switches, nothing else. */
export type LocalFunChange = Partial<Pick<LocalFunView, "on" | "mode" | "choices" | "countRequests">>;

const CHIPS: ReadonlySet<unknown> = new Set(["off", "ready", "writing", "unavailable"]);
const REASONS: ReadonlySet<unknown> = new Set(["down", "model_missing", "refused", "slow", "unusable"]);
const MODEL_MAX = 80;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Reads the office's view with a strict shape check; anything else is dropped, never trusted. */
export function parseLocalFunView(value: unknown): LocalFunView | undefined {
  if (!isObject(value)) return undefined;
  const { on, mode, choices, countRequests, chip, reason, today, cap, model, checkedAt } = value;
  if (typeof on !== "boolean" || typeof choices !== "boolean") return undefined;
  if (mode !== "backup" && mode !== "replace") return undefined;
  if (!CHIPS.has(chip)) return undefined;
  if (
    typeof today !== "number" ||
    !Number.isFinite(today) ||
    typeof cap !== "number" ||
    !Number.isFinite(cap)
  ) {
    return undefined;
  }
  if (typeof model !== "string" || model.length > MODEL_MAX) return undefined;
  return {
    on,
    mode,
    choices,
    countRequests: choices && countRequests === true,
    chip: chip as LocalChip,
    ...(REASONS.has(reason) ? { reason: reason as LocalReason } : {}),
    today,
    cap,
    model,
    ...(typeof checkedAt === "number" && Number.isFinite(checkedAt) ? { checkedAt } : {}),
  };
}

const CHIP_WORDS: Record<LocalChip, string> = {
  off: "Off",
  ready: "Ready",
  writing: "Writing",
  unavailable: "Not available",
};

/** The chip's one word. A shape goes with it on the page, so it never relies on colour. */
export const chipWords = (chip: LocalChip): string => CHIP_WORDS[chip]; // eslint-disable-line security/detect-object-injection -- a closed set of four words

/** One plain reason and the one thing to do, for each way Local fun can be not available. */
export function notAvailableWords(
  reason: LocalReason | undefined,
  model: string,
): { readonly reason: string; readonly step: string } {
  if (reason === "model_missing") {
    return {
      reason: `The model ${model} is not downloaded yet.`,
      step: "Download it with the command in the setup guide, then press Check.",
    };
  }
  if (reason === "slow") {
    return {
      reason: "It is too slow right now.",
      step: "Wait a few minutes or pick a smaller model, then press Check. The speed test in the setup guide shows how fast it is.",
    };
  }
  if (reason === "unusable") {
    return {
      reason: "Its answers were not usable.",
      step: "Press Check to try again. If it keeps happening, pick another model in the setup guide.",
    };
  }
  if (reason === "refused") {
    return {
      reason: "It is not on this computer.",
      step: "Set the address back to this computer. Nothing was sent.",
    };
  }
  return {
    reason: "The service is not running.",
    step: "Start it with the setup guide, then press Check.",
  };
}
