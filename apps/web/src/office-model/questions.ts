/**
 * Answering approvals from the office: an open question is what a waiting agent asks to do. The office sends it
 * only while it is open, and only to a window that has the key; the page never stores it.
 */
export interface Question {
  readonly id: string;
  readonly agentId: string;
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
