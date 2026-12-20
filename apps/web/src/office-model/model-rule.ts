import {
  modelWords,
  outsideToolOf,
  verdict,
  type ApprovalScope,
  type ModelChoice,
  type ModelSubject,
  type Shift,
} from "@parks-and-recs/core";

/**
 * The model rule on screen (spec: model-rules). The rule itself lives in core (`verdict`), so the page, the
 * office and the hooks always agree; this file only turns it into words for the Team list, the card, the
 * Control tower, Needs you and the Tokens tab. Words always go with colour.
 */

export interface ModelApprovalView {
  /** How far it reaches: one thread, every thread of a project, or one teammate everywhere. */
  readonly scope: ApprovalScope;
  /** The thread's id, the project's name or the teammate's id, by `scope`. */
  readonly key: string;
  readonly model: string;
  /** A local date, "2026-12-08". */
  readonly approvedOn: string;
}

/** A calm note: somewhere a model you did not approve is set or running. Nothing is stopped. */
export interface ModelAlertView {
  readonly agentId: string;
  readonly model: string;
  readonly where: "session" | "roster" | "shift";
  readonly shift?: string;
  /** Where the model is set, which picks the help text. */
  readonly runs: "local" | "cloud" | "task" | "roster";
  /** The thread and project of a session's note, when the office could tell. */
  readonly sessionId?: string;
  readonly project?: string;
}

/** What the office sends about the rule: your standing approvals, every open note, and each teammate's thread. */
export interface ModelRules {
  readonly approvals: readonly ModelApprovalView[];
  readonly alerts: readonly ModelAlertView[];
  readonly sessions: Readonly<Record<string, string>>;
}

export const NO_MODEL_RULES: ModelRules = { approvals: [], alerts: [], sessions: {} };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const optionalText = (value: unknown): boolean => value === undefined || typeof value === "string";
const isApproval = (value: unknown): value is ModelApprovalView =>
  isObject(value) &&
  (value.scope === "thread" || value.scope === "project" || value.scope === "agent") &&
  typeof value.key === "string" &&
  typeof value.model === "string" &&
  typeof value.approvedOn === "string";
const isAlert = (value: unknown): value is ModelAlertView =>
  isObject(value) &&
  typeof value.agentId === "string" &&
  typeof value.model === "string" &&
  (value.where === "session" || value.where === "roster" || value.where === "shift") &&
  (value.runs === "local" || value.runs === "cloud" || value.runs === "task" || value.runs === "roster") &&
  optionalText(value.shift) &&
  optionalText(value.sessionId) &&
  optionalText(value.project);

/** A light shape check: text from the office is only ever shown as text. */
export function isModelRules(value: unknown): value is ModelRules {
  return (
    isObject(value) &&
    Array.isArray(value.approvals) &&
    Array.isArray(value.alerts) &&
    isObject(value.sessions) &&
    Object.values(value.sessions).every((id) => typeof id === "string") &&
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
  /** The project as the office names it (not renamed), for a project approval. */
  readonly projectKey?: string | undefined;
}

/** Who a row is, for the rule: its teammate, its thread (as the office last said) and its project. */
const subjectOf = (row: ModelRow, rules: ModelRules): ModelSubject => ({
  agentId: row.agentId,
  sessionId: rules.sessions[row.agentId],
  project: row.projectKey,
});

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
  const decided = verdict(subjectOf(row, rules), model, rules.approvals);
  if (!decided.ok) return { words: `${modelWords(model)} · not approved`, state: "not-approved" };
  return { words: modelWords(model), state: decided.source === "approval" ? "approved" : "ok" };
}

/** Where a model came from, in words: "(team default)", "(set for this agent)", "(approved by you, Dec 8)". */
function sourceWords(
  subject: ModelSubject,
  model: string,
  choice: ModelChoice | undefined,
  rules: ModelRules,
  own: string,
): string {
  const decided = verdict(subject, model, rules.approvals);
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
  const source = sourceWords(subjectOf(row, rules), model, row.member.model, rules, "set for this agent");
  // Only the roster knows: say so, and that the session itself has not said which model it runs on.
  return facts.from === "roster"
    ? `Not reported (set in the roster: ${modelWords(model)}, ${source})`
    : `${modelWords(model)} (${source})`;
}

/** One line per shift for a scheduled agent, such as "Promo sweep: Haiku 5.5 (set for this shift)". */
export function shiftLines(row: ModelRow, rules: ModelRules): string[] {
  return (row.member.shifts ?? []).map(
    (shift) =>
      `${shift.name}: ${modelWords(shift.model.id)} (${sourceWords(subjectOf(row, rules), shift.model.id, shift.model, rules, "set for this shift")})`,
  );
}

/** What a note's button or the Control tower's Remove asks the office to do. */
export type ModelActionRequest =
  | {
      readonly action: "approve";
      readonly agentId: string;
      readonly model: string;
      readonly scope: ApprovalScope;
    }
  | {
      readonly action: "remove";
      readonly scope: ApprovalScope;
      readonly key: string;
      readonly model: string;
    };

/** The team's model, in the words of the help and the buttons. */
const RULE_MODEL = "Sonnet 5.5";

/** The only two texts Copy ever puts on the clipboard. Fixed, never built from anything a thread says. */
export const COPY_MODEL_COMMAND = "/model";
export const COPY_SWITCH_MESSAGE = `Please switch this thread to ${RULE_MODEL}.`;

/** One line of help for switching back. `copy` is set only where there are words to type or paste. */
export interface HelpStep {
  readonly text: string;
  readonly copy?: string;
  /** Words shown in a quote box under the line, when the line says to paste them. */
  readonly quote?: string;
}

/**
 * Plain help for bringing a model back to the rule, never a fix button: the office only listens, so it cannot
 * change a session's model, message a thread or stop work. /model belongs to Claude Code, so only a Claude
 * session on a computer or in the cloud gets a Copy.
 */
export function switchBackHelp(alert: ModelAlertView, name: string): readonly HelpStep[] {
  if (alert.runs === "local" || alert.runs === "cloud") {
    const local: HelpStep = {
      text: `In that thread, type ${COPY_MODEL_COMMAND} and choose ${RULE_MODEL}`,
      copy: COPY_MODEL_COMMAND,
    };
    if (alert.runs === "local") return [local];
    return [
      local,
      {
        text: "Or paste this message into the thread. It works only if the thread can switch its own model.",
        copy: COPY_SWITCH_MESSAGE,
        quote: COPY_SWITCH_MESSAGE,
      },
    ];
  }
  if (alert.runs === "task")
    return [
      {
        text: `Open ${name}'s scheduled task for ${alert.shift ?? "this shift"} and set the model to ${RULE_MODEL}`,
      },
    ];
  return [{ text: `Change it in the team roster, on ${name}'s line` }];
}

/** One "Allow ..." button: the reach it records, and its label with the model and the reach in it. */
export interface AllowChoice {
  readonly scope: ApprovalScope;
  readonly label: string;
  /** "covers 2 threads", on a project button that reaches more than one thread. */
  readonly covers?: string | undefined;
}

/** How many threads of this note's project are on the same model (what the project button would cover). */
export function threadsCovered(alert: ModelAlertView, alerts: readonly ModelAlertView[]): number {
  const same = alerts.filter(
    (other) =>
      other.where === "session" &&
      other.sessionId !== undefined &&
      other.project === alert.project &&
      other.model === alert.model,
  );
  return new Set(same.map((other) => other.sessionId)).size;
}

/**
 * The buttons of a note: each records a real approval, and says what it covers. A thread button, and a project
 * button on the first note of that project only (with how many threads it covers); a shift or the roster offers
 * the teammate. A session whose thread the office cannot tell offers the teammate too. No hide, no "keep the rule".
 */
export function allowChoices(
  alert: ModelAlertView,
  alerts: readonly ModelAlertView[],
  name: string,
  projectName: string | undefined,
): AllowChoice[] {
  const model = modelWords(alert.model);
  if (alert.where !== "session" || alert.sessionId === undefined)
    return [{ scope: "agent", label: `Allow ${model} for ${name}` }];
  const choices: AllowChoice[] = [{ scope: "thread", label: `Allow ${model} for this thread` }];
  const firstOfProject =
    alert.project !== undefined &&
    alerts.find(
      (other) => other.where === "session" && other.project === alert.project && other.model === alert.model,
    ) === alert;
  if (firstOfProject && projectName !== undefined) {
    const covered = threadsCovered(alert, alerts);
    choices.push({
      scope: "project",
      label: `Allow ${model} for ${projectName}`,
      covers: covered > 1 ? `covers ${String(covered)} threads` : undefined,
    });
  }
  return choices;
}

/** The Control tower's line for one approval, with its reach: "Everything in next-game may use Opus 5.5". */
export function approvalWords(approval: ModelApprovalView, target: string): string {
  const model = modelWords(approval.model);
  const date = `approved ${shortDay(approval.approvedOn)}`;
  if (approval.scope === "thread") return `${target} may use ${model} until it ends, ${date}`;
  if (approval.scope === "project") return `Everything in ${target} may use ${model}, ${date}`;
  return `${target} may use ${model} in every thread and shift, ${date}`;
}

/** The quiet line that stays in the Models group after an allow, until the next change. */
export function allowedLine(scope: ApprovalScope, model: string, target: string, name: string): string {
  const words = modelWords(model);
  if (scope === "thread")
    return `Allowed for this thread. ${name} may use ${words} until it ends. Remove it in the Control tower.`;
  if (scope === "project")
    return `Allowed for ${target}. Every thread there may use ${words}. Remove it in the Control tower.`;
  return `Allowed for ${target}. ${target} may use ${words} in every thread and shift. Remove it in the Control tower.`;
}
