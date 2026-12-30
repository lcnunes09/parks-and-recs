import { parseHireRecord, type HireRecord, type RunsOn } from "@parks-and-recs/core";

/** Mirrors the server's `HiresView` snapshot for the Needs you list and Hire card. */
export interface HiresView {
  readonly waiting: readonly HireRecord[];
  readonly hired: readonly HireRecord[];
  readonly strangers: readonly string[];
  readonly stillReporting: readonly string[];
}

export const NO_HIRES: HiresView = {
  waiting: [],
  hired: [],
  strangers: [],
  stillReporting: [],
};

export type HireActionOutcome = "ok" | "not-found" | "name-taken" | "limit-reached";

export interface HireActionResult {
  readonly agentId: string;
  readonly outcome: HireActionOutcome;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const stringList = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.every((item) => typeof item === "string") ? [...value] : undefined;

const recordList = (value: unknown): HireRecord[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const out: HireRecord[] = [];
  for (const item of value) {
    const parsed = parseHireRecord(item);
    if (parsed.ok) out.push(parsed.record);
  }
  return out;
};

/** Validates a hires snapshot received over the live window socket. */
export function parseHiresView(raw: unknown): HiresView | undefined {
  if (!isObject(raw)) return undefined;
  const waiting = recordList(raw.waiting);
  const hired = recordList(raw.hired);
  const strangers = stringList(raw.strangers);
  const stillReporting = stringList(raw.stillReporting);
  if (waiting === undefined || hired === undefined || strangers === undefined || stillReporting === undefined)
    return undefined;
  return { waiting, hired, strangers, stillReporting };
}

const OUTCOMES: ReadonlySet<unknown> = new Set(["ok", "not-found", "name-taken", "limit-reached"]);

export function parseHireActionResult(raw: unknown): HireActionResult | undefined {
  if (!isObject(raw)) return undefined;
  if (typeof raw.agentId !== "string" || !OUTCOMES.has(raw.outcome)) return undefined;
  return { agentId: raw.agentId, outcome: raw.outcome as HireActionOutcome };
}

/** Short chip label for the waiting row in Needs you. */
export function sourceChipLabel(runsOn: RunsOn): string {
  switch (runsOn) {
    case "local":
      return "Local";
    case "cloud":
      return "Cloud";
    case "scheduled":
      return "Scheduled";
  }
}

/** Full description of where an introduced agent runs on the Hire card. */
export function runsOnLabel(runsOn: RunsOn): string {
  switch (runsOn) {
    case "local":
      return "On this computer (local)";
    case "cloud":
      return "In the cloud";
    case "scheduled":
      return "On a schedule";
  }
}

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

/** Client-side check for the inline rename input on the Hire card. */
export function renameError(value: string): string | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) return "Enter a name to continue.";
  if (CONTROL.test(trimmed) || /[<>]/.test(trimmed)) return "Use plain text without angle brackets.";
  return undefined;
}
