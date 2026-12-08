import { ASKED_LINE, type SessionState } from "../state/index.ts";

/** What a thread that waits on the owner says (seat-threads-by-role): only what the office knows. */
export interface WaitingWords {
  readonly kind: "allow" | "question" | "needs-you";
  /** The words on the row: never a summary of what the thread said, because the office never reads text. */
  readonly text: string;
  /** The tool the thread wants to use, for "Allow this action". */
  readonly tool?: string;
  /** Whether the office can send the answer (Allow and Not now), which is only true for work on this computer. */
  readonly canAnswer: boolean;
}

/** The words for a waiting thread, or undefined when it is not waiting. */
export function waitingWords(
  session: Pick<SessionState, "state" | "tool" | "statusLine" | "runsIn">,
): WaitingWords | undefined {
  if (session.state !== "blocked") return undefined;
  if (session.statusLine === ASKED_LINE) return { kind: "question", text: ASKED_LINE, canAnswer: false };
  if (session.tool !== undefined) {
    return {
      kind: "allow",
      text: "Allow this action",
      tool: session.tool,
      canAnswer: session.runsIn !== "cloud",
    };
  }
  return { kind: "needs-you", text: "Needs you", canAnswer: false };
}
