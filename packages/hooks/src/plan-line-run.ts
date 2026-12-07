import { limitsFromStatus, parseOfficeToken, planLineText, type PlanLimits } from "@parks-and-recs/core";
import { portFrom } from "./reporter.ts";
import type { OfficeAddress, SendOutcome } from "./send.ts";

/**
 * The office's status line command (show-work-tokens). Claude Code runs it after each answer and shows what it
 * prints under the prompt. It keeps only the two plan limits from Claude Code's status input, prints one short
 * line ("Office · Plan 42% · week 18%") and passes the limits to the office on this computer for the Tokens tab's
 * meters. Nothing else from the status input is kept or sent (spec: Nothing else leaves).
 *
 * It never throws and never waits long: if the office is closed it still prints its line (spec: The office is
 * closed).
 */

/** Everything it touches, passed in so tests need no disk, network or clock (Dependency Inversion). */
export interface PlanLineDeps {
  readonly readStdin: () => Promise<string>;
  readonly readOfficeEnv: () => string;
  readonly env: NodeJS.ProcessEnv;
  readonly now: () => number;
  /** When it last sent a reading (ms), or undefined. */
  readonly readLastSent: () => number | undefined;
  readonly writeLastSent: (ms: number) => void;
  readonly send: (limits: PlanLimits, address: OfficeAddress) => Promise<SendOutcome>;
  readonly print: (text: string) => void;
}

/** A status line runs often; the office needs a reading at most once a minute. */
export const SEND_EVERY_MS = 60_000;

/** The two limits from the status input, or none when it cannot be read. */
async function limitsFrom(deps: PlanLineDeps): Promise<PlanLimits> {
  try {
    return limitsFromStatus(JSON.parse(await deps.readStdin()) as unknown, deps.now());
  } catch {
    return {};
  }
}

/** Sends the reading to the office when there is one, the office is set up here, and a minute has passed. */
async function passOn(limits: PlanLimits, deps: PlanLineDeps): Promise<void> {
  if (limits.fiveHour === undefined && limits.sevenDay === undefined && limits.sevenDayFable === undefined)
    return;
  // A cloud session has no office next door; its line still shows.
  if (deps.env.CLAUDE_CODE_REMOTE === "true") return;
  const last = deps.readLastSent();
  if (last !== undefined && deps.now() - last < SEND_EVERY_MS) return;
  const key = parseOfficeToken(deps.readOfficeEnv());
  if (key === undefined) return;
  try {
    deps.writeLastSent(deps.now());
  } catch {
    // Without the stamp it simply sends again next time: harmless.
  }
  await deps.send(limits, { port: portFrom(deps.env), token: key });
}

export async function runPlanLine(deps: PlanLineDeps): Promise<void> {
  const limits = await limitsFrom(deps);
  try {
    await passOn(limits, deps);
  } catch {
    // Deliberately silent: the line below must always print.
  }
  deps.print(planLineText(limits));
}
