import { meterOf, type PlanView, type PlanWindow } from "@parks-and-recs/core";

export type { PlanView } from "@parks-and-recs/core";

/**
 * The plan meter on the page (show-work-tokens): the percentages of your Claude plan's 5-hour and weekly limits,
 * exactly as Claude Code last reported them to the office's status line. Never worked out or guessed: no reading,
 * or a window that has reset since, reads "unknown".
 */

export const NO_PLAN: PlanView = { line: false };

const LABELS: Readonly<Record<PlanWindow, string>> = {
  fiveHour: "Plan: 5-hour limit",
  sevenDay: "Plan: weekly limit",
  sevenDayFable: "Plan: Weekly · Fable",
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** One meter card: its label, "42%" or "unknown", the share for the bar, and its small print. */
export interface PlanMeterCard {
  readonly label: string;
  readonly value: string;
  /** 0 to 100, for the bar. Left out when unknown (no bar). */
  readonly percent?: number;
  /** True for a plain statement instead of a number: drawn smaller and quieter. */
  readonly quiet?: boolean;
  readonly note: string;
}

const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const weekday = (ms: number) => new Date(ms).toLocaleDateString("en-US", { weekday: "short" });

/**
 * One meter card. `cloudOnly` is true when only cloud threads are working: a cloud thread runs no status line, so
 * the card says to open a terminal session instead of a bare "unknown". The Fable limit is not handed to the office
 * by Claude Code yet, so until a reading carries it the card says exactly that and never guesses.
 */
export function planMeterCard(
  view: PlanView,
  window: PlanWindow,
  now: number,
  cloudOnly = false,
): PlanMeterCard {
  // eslint-disable-next-line security/detect-object-injection -- window is one of the fixed names
  const label = LABELS[window];
  const meter = meterOf(view.reading, window, now);
  if (meter === undefined) {
    if (window === "sevenDayFable") {
      return {
        label,
        value: "Not reported by Claude Code yet",
        quiet: true,
        note: "Claude Code does not hand this limit to the office yet.",
      };
    }
    return {
      label,
      value: "unknown",
      note: cloudOnly
        ? "Open a terminal session to read your plan limits"
        : "Fills in from a terminal session with the office's status line.",
    };
  }
  const resets =
    meter.resetsAt - now > DAY_MS
      ? `${weekday(meter.resetsAt)} ${clock(meter.resetsAt)}`
      : clock(meter.resetsAt);
  return {
    label,
    value: `${String(Math.round(meter.usedPercent))}%`,
    percent: meter.usedPercent,
    note: `From your terminal, as of ${clock(meter.at)} · resets ${resets}`,
  };
}

/** The Control tower's line. */
export function planLineWords(view: PlanView): string {
  return view.line ? "Plan meter: on (status line)" : "Plan meter: off";
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isLimit = (value: unknown) =>
  value === undefined ||
  (isObject(value) &&
    typeof value.usedPercent === "number" &&
    value.usedPercent >= 0 &&
    value.usedPercent <= 100 &&
    typeof value.resetsAt === "number" &&
    Number.isFinite(value.resetsAt));

/** True for the office's plan view: the page never draws anything else. */
export function isPlanView(value: unknown): value is PlanView {
  if (!isObject(value) || typeof value.line !== "boolean") return false;
  const { reading } = value;
  if (reading === undefined) return true;
  return (
    isObject(reading) &&
    typeof reading.at === "string" &&
    !Number.isNaN(Date.parse(reading.at)) &&
    isLimit(reading.fiveHour) &&
    isLimit(reading.sevenDay) &&
    isLimit(reading.sevenDayFable)
  );
}
