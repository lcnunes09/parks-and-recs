import { gateWords } from "../harness.ts";
import { STATUS, type AgentView } from "../status.ts";

/** One line in the office chat. Work lines come from real work; social lines from free time. */
export interface ChatLine {
  /** When it was said, in milliseconds. */
  readonly at: number;
  /** Who said it, and who to (agent ids). */
  readonly from: string;
  readonly to?: string;
  readonly text: string;
  readonly kind: "work" | "social";
  readonly project?: string;
  /** Written by the model from the office's own token budget; the chat marks it "fun tokens". */
  readonly fun?: boolean;
  /** Social lines: the conversation they belong to ("cafe-3") and where ("the café"), to show them together. */
  readonly conversation?: string;
  readonly place?: string;
}

type NameOf = (agentId: string) => string;

/** One rule: does it fit this change, and if so what is said. A table of rules (Open/Closed), checked in order. */
interface Rule {
  readonly fits: (before: AgentView, after: AgentView) => boolean;
  readonly say: (before: AgentView, after: AgentView, nameOf: NameOf) => Omit<ChatLine, "at" | "kind">;
}

const groupOf = (view: AgentView) => STATUS[view.state].group;
const became = (state: AgentView["state"]) => (before: AgentView, after: AgentView) =>
  before.state !== state && after.state === state;

const RULES: readonly Rule[] = [
  {
    fits: (before, after) => before.helperOf === undefined && after.helperOf !== undefined,
    say: (_before, after, nameOf) => ({
      from: after.helperOf ?? after.agentId,
      to: after.agentId,
      text: `Over to you, ${nameOf(after.agentId)}`,
    }),
  },
  {
    fits: (before, after) => before.helperOf !== undefined && after.helperOf === undefined,
    say: (before, after, nameOf) => ({
      from: after.agentId,
      to: before.helperOf ?? after.agentId,
      text: `Done, back to you, ${nameOf(before.helperOf ?? after.agentId)}`,
    }),
  },
  {
    fits: became("blocked"),
    // The same gate words as Needs you, so a command's text can never appear: the page never receives it.
    say: (_before, after) => ({
      from: after.agentId,
      text:
        after.tool === undefined
          ? "I need your OK"
          : `I need your OK ${gateWords(after.tool).replace(/^wants /, "")}`,
    }),
  },
  {
    fits: became("replied"),
    say: (_before, after) => ({ from: after.agentId, text: "I have a reply for you" }),
  },
  {
    fits: (before, after) => groupOf(before) === "free" && groupOf(after) === "working",
    say: (_before, after) => ({
      from: after.agentId,
      text: after.project === undefined ? "Starting work" : `Starting on ${after.project}`,
    }),
  },
];

/**
 * What an agent says when its state changes from `before` to `after`, or nothing. An agent the window had no news
 * of counts as free. Only office facts are used: names, gate words and the project, never labels or commands.
 */
export function workLine(
  before: AgentView | undefined,
  after: AgentView,
  nameOf: NameOf,
  at: number,
): ChatLine | undefined {
  const previous = before ?? { agentId: after.agentId, state: "idle" };
  const rule = RULES.find((r) => r.fits(previous, after));
  if (rule === undefined) return undefined;
  const line = rule.say(previous, after, nameOf);
  return { at, ...line, kind: "work", ...(after.project === undefined ? {} : { project: after.project }) };
}
