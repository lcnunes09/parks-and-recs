import { isThreadId } from "../events/index.ts";
import type { RunsIn } from "../events/index.ts";

/** The address of a Claude cloud thread, built here from its id alone (never from an address a note carried). */
export function threadUrl(threadId: string): string | undefined {
  return isThreadId(threadId) ? `https://claude.ai/code/session_${threadId.slice("cse_".length)}` : undefined;
}

export interface AnswerPlace {
  /** What to say: "Open the thread" when there is a link, otherwise where the answer is, in words. */
  readonly words: string;
  /** Where "Open the thread" goes. Absent when the office does not know, so no button is shown. */
  readonly href?: string;
}

/**
 * Where to read an agent's answer (spec: tidy-office-panels, Where the answer is). Only a cloud session that told
 * the office its thread gets a link; everything else says honestly where the answer is, and never a dead button.
 */
export function answerPlace(session: {
  readonly runsIn?: RunsIn | undefined;
  readonly threadId?: string | undefined;
  readonly device?: string | undefined;
}): AnswerPlace {
  if (session.runsIn === "cloud") {
    const href = session.threadId === undefined ? undefined : threadUrl(session.threadId);
    return href === undefined
      ? { words: "The answer is in a Claude cloud thread" }
      : { words: "Open the thread", href };
  }
  return {
    words:
      session.device === undefined
        ? "The answer is in that session"
        : `The answer is in that session on ${session.device}`,
  };
}
