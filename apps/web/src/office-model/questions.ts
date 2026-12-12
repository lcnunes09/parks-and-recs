/**
 * Answering approvals from the office: an open question is what a waiting agent asks to do. The office sends it
 * only while it is open, and only to a window that has the key; the page never stores it.
 */
export interface Question {
  readonly id: string;
  readonly agentId: string;
  /** The thread that asked. An agent can run several threads, and an Allow must reach only the one that asked. */
  readonly sessionId: string;
  readonly tool: string;
  /** The command or file, cut and checked for secrets by the hook and the office. */
  readonly preview: string;
}

export type Behavior = "allow" | "deny";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** A light shape check: the text is only ever shown as text (React escapes it). */
export function isQuestion(value: unknown): value is Question {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.agentId === "string" &&
    typeof value.sessionId === "string" &&
    typeof value.tool === "string" &&
    typeof value.preview === "string"
  );
}

const FILE_TOOLS: ReadonlySet<string> = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

/** The one check before a Deny, so a slip of the finger does not stop an agent: "Deny Leo running this command?" */
export function denyQuestion(name: string, tool: string): string {
  const doing =
    tool === "Bash"
      ? "running this command"
      : FILE_TOOLS.has(tool)
        ? "changing this file"
        : "using this tool";
  return `Deny ${name} ${doing}?`;
}

/** What a panel row needs to know to claim an ask: which teammate holds it, which thread it is, if it is one. */
export interface AskTarget {
  readonly holderId: string | undefined;
  readonly sessionId: string | undefined;
}

/**
 * The ask a row may show Allow on. An ask belongs to the thread that made it (`sessionId`), never to the whole
 * teammate: with two threads on one teammate and one command waiting, only the asking thread's row gets the buttons.
 * A row that does not know its thread (a feature step) gets the teammate's ask only when that teammate has exactly
 * one ask and no other row; anything unclear shows no buttons, so you answer in Claude Code (fail closed).
 */
export function askForRow(
  row: AskTarget,
  allRows: readonly AskTarget[],
  questions: readonly Question[],
): Question | undefined {
  if (row.holderId === undefined) return undefined;
  const theirs = questions.filter((q) => q.agentId === row.holderId);
  if (row.sessionId !== undefined) return theirs.find((q) => q.sessionId === row.sessionId);
  const sharing = allRows.filter((other) => other.holderId === row.holderId);
  return theirs.length === 1 && sharing.length === 1 ? theirs[0] : undefined;
}
