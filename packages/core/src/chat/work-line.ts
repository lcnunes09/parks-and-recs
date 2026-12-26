import { toolActionWords } from "../view/harness-words.ts";
import { STATUS, type AgentView } from "../view/status.ts";
import { readableName, ROLE_TO_STAGE, stageWord } from "../work/stages.ts";
import { roleOfTitle, titleWithoutRole } from "../work/thread-role.ts";
import { waitingWords } from "../work/waiting-words.ts";

/** The longest thread title a line carries; the title is already allow-listed, this only keeps lines small. */
export const THREAD_TITLE_MAX = 120;

/** The piece of work a line is about: a stable key, the title the panel shows, and where it opens (cloud only). */
export interface ChatThread {
  readonly key: string;
  readonly title: string;
  readonly address?: string;
}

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
  /** Written by the model on this computer (Local fun): free of charge, so the chat marks it "local", not "fun tokens". */
  readonly local?: true;
  /** Social lines: the conversation they belong to ("cafe-3") and where ("the café"), to show them together. */
  readonly conversation?: string;
  readonly place?: string;
  /** Work lines: the thread the line is about. */
  readonly thread?: ChatThread;
  /** A stop that needs you: the page draws the orange bar while that thread still waits. */
  readonly stop?: true;
  /** When an extra teammate said it: the role they were hired for ("builder"), kept so Chat can still say it after they leave. */
  readonly skill?: string;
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
    [line.to, line.project, line.conversation, line.place, line.skill].every(textOrNothing) &&
    (line.fun === undefined || typeof line.fun === "boolean") &&
    (line.local === undefined || line.local === true) &&
    (line.cloud === undefined || line.cloud === true) &&
    (line.stop === undefined || line.stop === true) &&
    (line.thread === undefined || isChatThread(line.thread))
  );
}

function isChatThread(value: unknown): value is ChatThread {
  if (typeof value !== "object" || value === null) return false;
  const thread = value as Record<string, unknown>;
  return (
    typeof thread.key === "string" &&
    typeof thread.title === "string" &&
    thread.title.length <= THREAD_TITLE_MAX &&
    textOrNothing(thread.address)
  );
}

type NameOf = (agentId: string) => string;

const groupOf = (view: AgentView) => STATUS[view.state].group;

/**
 * The thread a view works on, from its session's title; nothing is guessed when it has no title. A thread of a
 * feature is named as the Threads panel's row names it (the piece of work), so row and line read alike.
 */
export function threadOf(view: AgentView): ChatThread | undefined {
  const title = titleWithoutRole(view.sessionName)?.trim();
  if (view.sessionName === undefined || title === undefined || title === "") return undefined;
  return {
    key: `${view.agentId}:${view.sessionName}`,
    title: (view.feature === undefined ? title : readableName(view.feature)).slice(0, THREAD_TITLE_MAX),
    ...(view.threadId === undefined ? {} : { address: view.threadId }),
  };
}

/** "Review", "Build" and so on from the role the title names; a Generalist or no role has no step word. */
function stepWord(view: AgentView): string | undefined {
  const skill = roleOfTitle(view.sessionName)?.skill;
  const stage = skill === undefined ? undefined : ROLE_TO_STAGE.get(skill);
  return stage === undefined ? undefined : stageWord(stage);
}

/** What the panel and Chat both say for a thread that stopped for you: one function, so they cannot differ. */
export function stopWords(view: AgentView): string {
  const waiting = waitingWords(view);
  if (waiting === undefined) return "Needs you";
  return waiting.tool === undefined ? waiting.text : `${waiting.text} · ${toolActionWords(waiting.tool)}`;
}

const sentence = (verb: string, view: AgentView, thread: ChatThread | undefined) =>
  [verb, stepWord(view), thread === undefined ? undefined : `in ${thread.title}`]
    .filter((part) => part !== undefined)
    .join(" ");

/** One rule: does it fit this change, and if so what is said. A table of rules (Open/Closed), checked in order. */
interface Rule {
  readonly fits: (before: AgentView, after: AgentView) => boolean;
  readonly say: (after: AgentView, thread: ChatThread | undefined) => Pick<ChatLine, "text" | "stop">;
}

const RULES: readonly Rule[] = [
  {
    // A helper starting, working or finishing says nothing: the panel shows it.
    fits: (before, after) => before.helperOf !== undefined || after.helperOf !== undefined,
    say: () => ({ text: "" }),
  },
  {
    fits: (before, after) => before.state !== "blocked" && after.state === "blocked",
    // The same words as the panel's row, so a command's text can never appear: the page never receives it.
    say: (after) => ({ text: stopWords(after), stop: true }),
  },
  {
    fits: (before, after) => before.state !== "done" && after.state === "done",
    say: (after, thread) => ({ text: sentence("Wrapped up", after, thread) }),
  },
  {
    // The first time a thread works. Whether it already started is the office's to know (see OfficeChat).
    fits: (before, after) => groupOf(before) === "free" && groupOf(after) === "working",
    say: (after, thread) => ({ text: sentence("Started", after, thread) }),
  },
];

/**
 * What an agent says when its state changes from `before` to `after`, or nothing. An agent the window had no news
 * of counts as free. Only office facts are used: names, gate words and the project, never labels or commands.
 */
export function workLine(
  before: AgentView | undefined,
  after: AgentView,
  _nameOf: NameOf,
  at: number,
): ChatLine | undefined {
  const previous = before ?? { agentId: after.agentId, state: "idle" };
  const rule = RULES.find((r) => r.fits(previous, after));
  if (rule === undefined) return undefined;
  const thread = threadOf(after);
  const said = rule.say(after, thread);
  if (said.text === "") return undefined;
  return {
    at,
    from: after.agentId,
    ...said,
    kind: "work",
    ...(thread === undefined ? {} : { thread }),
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
