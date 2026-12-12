import { modelWords, outsideToolOf, verdict, type ModelChoice, type Shift } from "@parks-and-recs/core";

/**
 * The model rule on screen (spec: model-rules). The rule itself lives in core (`verdict`), so the page, the
 * office and the hooks always agree; this file only turns it into words for the Team list, the card, the
 * Control tower, Needs you and the Tokens tab. Words always go with colour.
 */

export interface ModelApprovalView {
  readonly agentId: string;
  readonly model: string;
  /** A local date, "2026-12-08". */
  readonly approvedOn: string;
}

export interface ModelAlertView {
  readonly agentId: string;
  readonly model: string;
  readonly where: "session" | "roster" | "shift";
  readonly shift?: string;
}

/** What the office sends about the rule: your standing approvals and every open alert. */
export interface ModelRules {
  readonly approvals: readonly ModelApprovalView[];
  readonly alerts: readonly ModelAlertView[];
}

export const NO_MODEL_RULES: ModelRules = { approvals: [], alerts: [] };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const isApproval = (value: unknown): value is ModelApprovalView =>
  isObject(value) &&
  typeof value.agentId === "string" &&
  typeof value.model === "string" &&
  typeof value.approvedOn === "string";
const isAlert = (value: unknown): value is ModelAlertView =>
  isObject(value) &&
  typeof value.agentId === "string" &&
  typeof value.model === "string" &&
  (value.where === "session" || value.where === "roster" || value.where === "shift") &&
  (value.shift === undefined || typeof value.shift === "string");

/** A light shape check: text from the office is only ever shown as text. */
export function isModelRules(value: unknown): value is ModelRules {
  return (
    isObject(value) &&
    Array.isArray(value.approvals) &&
    Array.isArray(value.alerts) &&
    value.approvals.every(isApproval) &&
    value.alerts.every(isAlert)
  );
}

/** What the model words need about an agent: what its session reported, and what the roster sets. */
export interface ModelRow {
  readonly agentId: string;
  readonly model?: string | undefined;
  /** What the office counted from the session logs today, per model (used when the session did not report). */
  readonly work?:
    { readonly models: readonly { readonly model: string; readonly today: number }[] } | undefined;
  readonly member: {
    /** The roster kind: an outside tool's agent (such as the Codex teammate) is not judged by the house rule. */
    readonly kind?: string | undefined;
    readonly model?: ModelChoice | undefined;
    readonly shifts?: readonly Shift[] | undefined;
  };
}

export type ChipState = "ok" | "approved" | "not-approved";

/**
 * The one model the agent runs on, and where we know it from: what its session reported, else the model that did
 * most of today's work in the session log, else (only as a fact about set-up, never as the running model) the roster's.
 */
function modelFacts(
  row: ModelRow,
): { readonly id: string; readonly from: "reported" | "log" | "roster" } | undefined {
  if (row.model !== undefined) return { id: row.model, from: "reported" };
  const logged = (row.work?.models ?? [])
    .filter((m) => m.today > 0)
    .reduce<{ model: string; today: number } | undefined>(
      (best, m) => (best === undefined || m.today > best.today ? m : best),
      undefined,
    );
  if (logged !== undefined) return { id: logged.model, from: "log" };
  const roster = row.member.model?.id;
  return roster === undefined ? undefined : { id: roster, from: "roster" };
}

/** The one model an agent runs on, by the same rule as its chip (reported, else the log, else the roster's). */
export const modelOf = (row: ModelRow): string | undefined => modelFacts(row)?.id;

/** "2026-12-08" → "Dec 8", in this computer's language. */
function shortDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, date ?? 1).toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
}

/** The chip on a Team row, the Board, the Control tower and Tokens. None when nobody said which model. */
export function modelChip(
  row: ModelRow,
  rules: ModelRules,
): { readonly words: string; readonly state: ChipState } | undefined {
  const model = modelOf(row);
  if (model === undefined) return undefined;
  // The house rule is for the Claude team: an outside tool's model is a plain fact, never "Not approved".
  if (outsideToolOf(row.member.kind) !== undefined) return { words: modelWords(model), state: "ok" };
  const decided = verdict(row.agentId, model, rules.approvals);
  if (!decided.ok) return { words: `Not approved: ${modelWords(model)}`, state: "not-approved" };
  return { words: modelWords(model), state: decided.source === "approval" ? "approved" : "ok" };
}

/** Where a model came from, in words: "(team default)", "(set for this agent)", "(approved by you, Dec 8)". */
function sourceWords(
  agentId: string,
  model: string,
  choice: ModelChoice | undefined,
  rules: ModelRules,
  own: string,
): string {
  const decided = verdict(agentId, model, rules.approvals);
  if (!decided.ok) return "not approved";
  if (decided.source === "approval") return `approved by you, ${shortDay(decided.approvedOn)}`;
  if (choice !== undefined && choice.id === model)
    return choice.source === "team-default" ? "team default" : own;
  return "follows the house rule";
}

/** The card's own Model line: what the session reported or, failing that, what its log shows; never the roster's. */
export function sessionModelLine(row: ModelRow): string {
  const facts = modelFacts(row);
  if (facts?.from === "reported") return `Started on ${modelWords(facts.id)}`;
  if (facts?.from === "log") return `${modelWords(facts.id)} (from the session log)`;
  return "Not reported";
}

/** The card's Model line (spec: How it runs, on the agent card). */
export function modelLine(row: ModelRow, rules: ModelRules): string {
  const facts = modelFacts(row);
  if (facts === undefined) return "Not reported";
  const model = facts.id;
  const tool = outsideToolOf(row.member.kind);
  if (tool !== undefined)
    return `${modelWords(model)} (reported by ${tool}; the Sonnet 5.5 rule is for the Claude team)`;
  if (facts.from === "log") return `${modelWords(model)} (from the session log)`;
  const source = sourceWords(row.agentId, model, row.member.model, rules, "set for this agent");
  // Only the roster knows: say so, and that the session itself has not said which model it runs on.
  return facts.from === "roster"
    ? `Not reported (set in the roster: ${modelWords(model)}, ${source})`
    : `${modelWords(model)} (${source})`;
}

/** One line per shift for a scheduled agent, such as "Promo sweep: Haiku 5.5 (set for this shift)". */
export function shiftLines(row: ModelRow, rules: ModelRules): string[] {
  return (row.member.shifts ?? []).map(
    (shift) =>
      `${shift.name}: ${modelWords(shift.model.id)} (${sourceWords(row.agentId, shift.model.id, shift.model, rules, "set for this shift")})`,
  );
}

/** Where to change a model that breaks the rule (the office never changes it itself). */
export function whereToChange(alert: ModelAlertView, name: string): string {
  if (alert.where === "session") return "Change it in this session: use /model";
  if (alert.where === "shift")
    return `Change it in ${name}'s scheduled task for ${alert.shift ?? "this shift"}`;
  return `Change it in the team roster, on ${name}'s line`;
}

/** "Leo may use Opus 5.5, approved Dec 8". */
export function approvalWords(approval: ModelApprovalView, name: string): string {
  return `${name} may use ${modelWords(approval.model)}, approved ${shortDay(approval.approvedOn)}`;
}
