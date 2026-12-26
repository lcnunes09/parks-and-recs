import {
  echoes,
  moveWords,
  spotWords,
  threadOf,
  workLine,
  type AgentView,
  type ChatLine,
  type SeatedMember,
} from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { ChatBook } from "./sqlite-chat-book.ts";

/** How many lines a window that just opened is sent, and how many the office keeps at hand for echo checks. */
export const CHAT_SHOWN = 100;

export interface OfficeChatDeps {
  readonly book: ChatBook;
  readonly bus: EventBus<OfficeMessage>;
  readonly team: readonly SeatedMember[];
  /** Everyone's status when the office started: only changes after this say something. */
  readonly agents: readonly AgentView[];
  readonly now: () => number;
}

export interface OfficeChat {
  /** Today's newest lines, oldest first, for a window that just opened ("A reload keeps the chat"). */
  newest(): ChatLine[];
  stop(): void;
}

const localMidnight = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);

/**
 * The office's chat for today, made in the office with the same rules the page used, so every window shows the
 * same lines and a reload keeps them. Work lines come from status changes, life lines from what really happened in
 * free time (0 tokens), and the evening thoughts from the fun budget. Each new line goes to every window.
 */
export function startOfficeChat(deps: OfficeChatDeps): OfficeChat {
  const names = new Map(deps.team.map((member) => [member.agentId, member.name ?? member.title]));
  const nameOf = (agentId: string) => names.get(agentId) ?? agentId;
  const agents = new Map(deps.agents.map((agent) => [agent.agentId, agent]));
  let today = localMidnight(deps.now());
  deps.book.forgetBefore(today);
  let recent = deps.book.newest(CHAT_SHOWN);
  // Per thread: whether its step already started (a wake after a pause is not a new start), and whether a stop
  // for you is still unanswered (a repeat stop adds no line). Both live only as long as the office runs.
  const started = new Set<string>();
  const openStops = new Set<string>();

  const add = (said: ChatLine | undefined) => {
    if (said === undefined) return;
    // An extra's lines of every kind carry the role they were hired for, so Chat can word it after they leave.
    const skill = agents.get(said.from)?.extra?.skill;
    const line = skill === undefined || said.skill !== undefined ? said : { ...said, skill };
    const day = localMidnight(line.at);
    if (day > today) {
      // A new day: yesterday's chat goes.
      today = day;
      deps.book.forgetBefore(today);
      recent = [];
    }
    if (echoes(recent, line)) return;
    deps.book.add(line);
    recent = [...recent, line].slice(-CHAT_SHOWN);
    deps.bus.publish({ kind: "chat_said", line });
  };

  const unsubscribe = deps.bus.subscribe((message) => {
    switch (message.kind) {
      case "agent_changed": {
        const after = message.agent;
        const before = agents.get(after.agentId);
        const key = threadOf(after)?.key ?? `${after.agentId}:`;
        // Answered: the thread left the stop, so its next stop is a new line.
        if (before?.state === "blocked" && after.state !== "blocked") openStops.delete(key);
        const line = workLine(before, after, nameOf, deps.now());
        agents.set(after.agentId, after);
        if (line === undefined) return;
        if (line.stop === true) {
          if (openStops.has(key)) return;
          openStops.add(key);
        } else if (after.state === "done") {
          started.delete(key);
        } else {
          if (started.has(key)) return;
          started.add(key);
        }
        add(line);
        return;
      }
      case "life_lived":
        for (const move of message.moves) {
          const text = moveWords(move, nameOf);
          if (text !== undefined) add({ at: message.at, from: move.agent, text, kind: "life" });
        }
        // Lines said at a meeting: kept together by their conversation, with where it was.
        for (const { speaker, text, fun, source, spot, conversation } of message.said) {
          const place = spotWords(spot);
          add({
            at: message.at,
            from: speaker,
            text,
            kind: "social",
            conversation,
            place,
            ...(fun ? { fun } : {}),
            ...(source === "local" ? { local: true as const } : {}),
          });
        }
        return;
      case "invite_said":
        add(message.line);
        return;
      case "office_said":
        // A calm notice is the office speaking at 0 tokens; thoughts and the thank-you are written from the budget.
        if (message.line.kind === "notice") {
          add({ at: deps.now(), from: message.line.from, text: message.line.text, kind: "life" });
          return;
        }
        // Evening thoughts and the star's thank-you: written from the budget, so marked "fun tokens".
        add({ at: deps.now(), from: message.line.from, text: message.line.text, kind: "social", fun: true });
        return;
      default:
        return;
    }
  });

  return {
    newest: () => recent,
    stop: unsubscribe,
  };
}
