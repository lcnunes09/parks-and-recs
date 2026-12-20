/**
 * The team's model rule, in one place: every agent works on Sonnet 5.5; Opus or Fable needs the owner's OK.
 * Pure functions, so the server, the hooks and the page all ask the same question and get the same answer
 * (no copy of the rule can drift). Families are matched by name, so a new Sonnet or Opus needs no change here.
 */

/** The model an agent uses when the roster gives it none. */
export const TEAM_DEFAULT_MODEL = "claude-sonnet-5-5";

export type ModelFamily = "sonnet" | "haiku" | "opus" | "fable" | "unknown";
/** "allowed": no question needed. "needs-ok": only with the owner's approval. */
export type ModelTier = "allowed" | "needs-ok";

/**
 * Families any agent may use without asking. Haiku is smaller and cheaper than Sonnet, so it is allowed too;
 * changing that is this one line (an owner decision).
 */
export const ALLOWED_FAMILIES: ReadonlySet<ModelFamily> = new Set<ModelFamily>(["sonnet", "haiku"]);

const FAMILY_WORDS: ReadonlyMap<ModelFamily, string> = new Map([
  ["opus", "Opus"],
  ["sonnet", "Sonnet"],
  ["haiku", "Haiku"],
  ["fable", "Fable"],
]);

const NUMBER = /^\d{1,2}$/;
const DATE = /^\d{8}$/;
/** Claude Code adds a context-window note such as "[1m]"; it does not change the model. */
const CONTEXT_SUFFIX = /\[[0-9a-z]{1,8}\]$/i;

function familyNamed(name: string): ModelFamily | undefined {
  const lower = name.toLowerCase();
  return lower !== "unknown" && FAMILY_WORDS.has(lower as ModelFamily) ? (lower as ModelFamily) : undefined;
}

/**
 * The family and version of a model id. Ids take the shape "claude-<family>-<major>[-<minor>][-<yyyymmdd>]",
 * optionally with a "[1m]" note; a bare alias such as "sonnet" has no version. Anything else is "unknown":
 * the office never guesses which model ran.
 */
export function modelFamily(id: string): { readonly family: ModelFamily; readonly version?: string } {
  const alias = familyNamed(id);
  if (alias !== undefined) return { family: alias };

  const [maker, name = "", major = "", ...rest] = id.replace(CONTEXT_SUFFIX, "").split("-");
  const family = familyNamed(name);
  const minor = rest[0] !== undefined && NUMBER.test(rest[0]) ? rest.shift() : undefined;
  const tailOk = rest.length === 0 || (rest.length === 1 && DATE.test(rest[0] ?? ""));
  if (maker !== "claude" || family === undefined || !NUMBER.test(major) || !tailOk) {
    return { family: "unknown" };
  }
  return { family, version: minor === undefined ? major : `${major}.${minor}` };
}

/** Whether a model may be used without asking. Unknown models need the owner's OK (fail closed). */
export function tierOf(id: string): ModelTier {
  return ALLOWED_FAMILIES.has(modelFamily(id).family) ? "allowed" : "needs-ok";
}

/** A model id in plain words: "claude-fable-5-2" → "Fable 5.2". An id it does not know is shown as it is. */
export function modelWords(id: string): string {
  const { family, version } = modelFamily(id);
  const words = FAMILY_WORDS.get(family);
  if (words === undefined) return id;
  return version === undefined ? words : `${words} ${version}`;
}

/** The same model: same family and version ("[1m]" and dates ignored). Unknown ids must match exactly. */
export function sameModel(a: string, b: string): boolean {
  const left = modelFamily(a);
  const right = modelFamily(b);
  if (left.family === "unknown" || right.family === "unknown") return a === b;
  return left.family === right.family && left.version === right.version;
}

/** How far a standing approval reaches: one thread, every thread of a project, or one teammate everywhere. */
export type ApprovalScope = "thread" | "project" | "agent";

/**
 * A standing approval: one model version for one reach. `key` is the thread's session id, the project's name or
 * the teammate's id, by `scope`. `approvedOn` is a local date, "2026-12-08".
 */
export interface ModelApproval {
  readonly scope: ApprovalScope;
  readonly key: string;
  readonly model: string;
  readonly approvedOn: string;
}

/** Who is asking to use a model. Thread and project are only known when the office could tell. */
export interface ModelSubject {
  readonly agentId: string;
  readonly sessionId?: string | undefined;
  readonly project?: string | undefined;
}

export type Verdict =
  | { readonly ok: true; readonly source: "rule" }
  | {
      readonly ok: true;
      readonly source: "approval";
      readonly approvedOn: string;
      readonly scope: ApprovalScope;
    }
  | { readonly ok: false };

/** The key a subject has for an approval's scope; undefined when the office could not tell (never matches). */
function keyFor(subject: ModelSubject, scope: ApprovalScope): string | undefined {
  if (scope === "thread") return subject.sessionId;
  if (scope === "project") return subject.project;
  return subject.agentId;
}

/** Whether a subject may use a model: by the house rule, by a standing approval, or not at all. */
export function verdict(subject: ModelSubject, model: string, approvals: readonly ModelApproval[]): Verdict {
  if (tierOf(model) === "allowed") return { ok: true, source: "rule" };
  const approval = approvals.find((a) => {
    const key = keyFor(subject, a.scope);
    return key !== undefined && key === a.key && sameModel(a.model, model);
  });
  return approval === undefined
    ? { ok: false }
    : { ok: true, source: "approval", approvedOn: approval.approvedOn, scope: approval.scope };
}
