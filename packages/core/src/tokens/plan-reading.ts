import { z } from "zod";

/**
 * The plan meter (show-work-tokens): how much of your Claude plan's 5-hour and weekly limits you have used, as
 * Claude Code itself reports it to a status line command. The office never works out or guesses a percentage: it
 * shows what Claude Code said, when that was, and "unknown" when it has nothing current (spec: Plan meter with
 * real numbers only).
 */

/** The latest a reset time can sensibly be: about 300 years from 1970, in seconds. Guards against nonsense. */
const MAX_UNIX_SECONDS = 1e10;

const limitSchema = z.object({
  /** 0 to 100, as Claude Code reports it. */
  usedPercent: z.number().min(0).max(100),
  /** When the window resets, in Unix seconds. */
  resetsAt: z.number().int().positive().max(MAX_UNIX_SECONDS),
});

/** What `POST /plan` accepts. Anything else in the body is dropped, never stored. */
export const planLimitsSchema = z.object({
  fiveHour: limitSchema.optional(),
  sevenDay: limitSchema.optional(),
  /** The weekly limit for Fable only. Claude Code does not report it yet; kept ready for when it does. */
  sevenDayFable: limitSchema.optional(),
});

export type PlanLimit = z.infer<typeof limitSchema>;
export type PlanLimits = z.infer<typeof planLimitsSchema>;
export type PlanWindow = "fiveHour" | "sevenDay" | "sevenDayFable";

/** The last reading the office received, with the time it arrived (ISO, the office's own clock). */
export interface PlanReading extends PlanLimits {
  readonly at: string;
}

/** A stored or received reading: the limits and when they arrived. Anything else is dropped. */
export const planReadingSchema = planLimitsSchema.extend({ at: z.iso.datetime({ offset: true }) });

/** What the page gets: whether the office's status line is set up here, and the last reading if any. */
export interface PlanView {
  /** True when Claude Code's settings on this computer run the office's status line ("Plan meter: on"). */
  readonly line: boolean;
  readonly reading?: PlanReading;
}

/** One meter as the page shows it. Times in milliseconds. */
export interface PlanMeter {
  readonly usedPercent: number;
  readonly resetsAt: number;
  readonly at: number;
}

/** One window from Claude Code's status input, or nothing when it is missing, odd or already over. */
function limitFrom(window: unknown, nowMs: number): PlanLimit | undefined {
  if (typeof window !== "object" || window === null) return undefined;
  const w = window as { used_percentage?: unknown; resets_at?: unknown };
  const parsed = limitSchema.safeParse({ usedPercent: w.used_percentage, resetsAt: w.resets_at });
  if (!parsed.success || parsed.data.resetsAt * 1000 <= nowMs) return undefined;
  return parsed.data;
}

/**
 * The windows from the status line's input, and nothing else from it: not the folder, the model, the session
 * or the cost (spec: Nothing else leaves). Claude Code sends `rate_limits` only on Pro, Max and Ultra plans, and
 * only after the session's first answer, so an empty result is normal.
 */
export function limitsFromStatus(status: unknown, nowMs: number): PlanLimits {
  if (typeof status !== "object" || status === null) return {};
  const rateLimits = (status as { rate_limits?: unknown }).rate_limits;
  if (typeof rateLimits !== "object" || rateLimits === null) return {};
  const r = rateLimits as { five_hour?: unknown; seven_day?: unknown; seven_day_fable?: unknown };
  const fiveHour = limitFrom(r.five_hour, nowMs);
  const sevenDay = limitFrom(r.seven_day, nowMs);
  // Claude Code does not send a Fable bucket today; the name is the obvious one and is ignored while absent.
  const sevenDayFable = limitFrom(r.seven_day_fable, nowMs);
  return {
    ...(fiveHour === undefined ? {} : { fiveHour }),
    ...(sevenDay === undefined ? {} : { sevenDay }),
    ...(sevenDayFable === undefined ? {} : { sevenDayFable }),
  };
}

/** The status line's one short line: "Office · Plan 42% · week 18%", or just "Office". */
export function planLineText(limits: PlanLimits): string {
  const parts = ["Office"];
  if (limits.fiveHour !== undefined) parts.push(`Plan ${String(Math.round(limits.fiveHour.usedPercent))}%`);
  if (limits.sevenDay !== undefined) parts.push(`week ${String(Math.round(limits.sevenDay.usedPercent))}%`);
  return parts.join(" · ");
}

/** One meter from the last reading, or undefined ("unknown") when there is none or its window has reset. */
export function meterOf(
  reading: PlanReading | undefined,
  window: PlanWindow,
  nowMs: number,
): PlanMeter | undefined {
  // eslint-disable-next-line security/detect-object-injection -- window is one of the two fixed names
  const limit = reading?.[window];
  if (reading === undefined || limit === undefined) return undefined;
  const resetsAt = limit.resetsAt * 1000;
  if (resetsAt <= nowMs) return undefined;
  return { usedPercent: limit.usedPercent, resetsAt, at: Date.parse(reading.at) };
}
