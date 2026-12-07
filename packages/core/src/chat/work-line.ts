import { gateWords } from "../view/harness-words.ts";
import { STATUS, type AgentView } from "../view/status.ts";
import { toolWords } from "../view/tool-words.ts";

/**
 * One line in the office chat. Work lines come from real work; life lines are what really happened in free time
 * (who went where), at 0 tokens; social lines are words the model wrote from the fun budget.
 */
export interface ChatLine {
  /** When it was said, in milliseconds. */
  readonly at: number;
  /** Who said it, and who to (agent ids). */
  readonly from: string;
  readonly to?: string;
  readonly text: string;
  readonly kind: "work" | "life" | "social";
  readonly project?: string;
  /** Work done in Claude's cloud: the line's small print says "in the cloud". */
  readonly cloud?: true;
  /** Written by the model from the office's own token budget; the chat marks it "fun tokens". */
  readonly fun?: boolean;
  /** Social lines: the conversation they belong to ("cafe-3") and where ("the café"), to show them together. */
  readonly conversation?: string;
  readonly place?: string;
}

const CHAT_KINDS: ReadonlySet<unknown> = new Set(["work", "life", "social"]);
const textOrNothing = (value: unknown) => value === undefined || typeof value === "string";

/** Whether a line from the office has what the chat shows; it is only ever shown as text (React escapes it). */
export function isChatLine(value: unknown): value is ChatLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.at === "number" &&
    typeof line.from === "string" &&
    typeof line.text === "string" &&
    CHAT_KINDS.has(line.kind) &&
    [line.to, line.project, line.conversation, line.place].every(textOrNothing) &&
    (line.fun === undefined || typeof line.fun === "boolean") &&
    (line.cloud === undefined || line.cloud === true)
  );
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
    // What it starts doing, in the same words as its status ("Reading files", "Thinking"). Only the tool's
    // name is used, never the session's name or topic, so nothing you typed can show here.
    say: (_before, after) => ({
      from: after.agentId,
      text:
        after.state === "calling_tool" && after.tool !== undefined
          ? toolWords(after.tool)
          : STATUS[after.state].word,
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
  return {
    at,
    ...line,
    kind: "work",
    ...(after.project === undefined ? {} : { project: after.project }),
    ...(after.runsIn === "cloud" ? { cloud: true as const } : {}),
  };
}

/** How long the same agent keeps quiet about the same thing: an echo within this is left out of the log. */
export const ECHO_MS = 10 * 60_000;

/**
 * True when `line` is a work or life line the same agent already had, word for word, within the last 10 minutes.
 * Model-written lines are never left out: each one was paid for.
 */
export function echoes(log: readonly ChatLine[], line: ChatLine): boolean {
  if (line.kind === "social") return false;
  return log.some(
    (said) =>
      said.kind === line.kind &&
      said.from === line.from &&
      said.text === line.text &&
      line.at - said.at < ECHO_MS,
  );
}
