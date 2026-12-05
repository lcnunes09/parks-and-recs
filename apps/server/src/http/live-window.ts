import type { SeatedMember } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { OfficeProjection } from "../projection/office-projection.ts";
import type { Behavior, QuestionDesk } from "../questions/question-desk.ts";
import { tokenMatches } from "./token-check.ts";

/** WebSocket close code for "policy violation": used for every refusal, with the same reason. */
export const NOT_ALLOWED_CLOSE_CODE = 1008;
const OPEN = 1;

/**
 * The few things this file needs from a WebSocket. Depending on this small shape (Interface
 * Segregation) keeps the live-window rules testable and independent of the WebSocket library.
 */
export interface LiveSocket {
  readonly readyState: number;
  send(data: string): void;
  close(code: number, reason: string): void;
  once(event: "message", listener: (data: unknown) => void): unknown;
  on(event: "message", listener: (data: unknown) => void): unknown;
  on(event: "close", listener: () => void): unknown;
}

export interface LiveWindowDeps {
  readonly token: string;
  readonly projection: OfficeProjection;
  readonly team: readonly SeatedMember[];
  readonly bus: EventBus<OfficeMessage>;
  readonly authTimeoutMs: number;
  /** Which release this office is, such as "v0.7.0" ("dev" when run from a clone), shown beside the office name. */
  readonly version: string;
  /** This computer's name, when the office shares with your other computers (one-office). */
  readonly device?: string;
  /** Open approvals the window may answer, when answering from the office is on. */
  readonly questions?: QuestionDesk;
  /** Called after an answer was taken, for the office's log. */
  readonly onAnswer?: (line: { readonly answered: Behavior; readonly agentId: string }) => void;
}

/** The one message a window may send after the key: your answer to an open question. Anything else is ignored. */
export function parseAnswer(text: string): { readonly id: string; readonly behavior: Behavior } | undefined {
  let message: unknown;
  try {
    message = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof message !== "object" || message === null) return undefined;
  const { type, id, behavior } = message as Record<string, unknown>;
  if (type !== "answer" || typeof id !== "string" || id.length > 64) return undefined;
  if (behavior !== "allow" && behavior !== "deny") return undefined;
  return { id, behavior };
}

const asText = (data: unknown): string => (Buffer.isBuffer(data) ? data.toString("utf8") : "");

/**
 * One open office window. Browsers cannot add headers to WebSockets, so the window proves it has the
 * key with its first message. Until then it receives nothing; a wrong or late key closes it.
 */
export function handleLiveWindow(socket: LiveSocket, deps: LiveWindowDeps): void {
  const refuse = (): void => {
    socket.close(NOT_ALLOWED_CLOSE_CODE, "not allowed");
  };
  const timer = setTimeout(refuse, deps.authTimeoutMs);
  socket.on("close", () => {
    clearTimeout(timer);
  });

  socket.once("message", (data) => {
    clearTimeout(timer);
    if (!tokenMatches(asText(data), deps.token)) {
      refuse();
      return;
    }

    const send = (message: object): void => {
      if (socket.readyState === OPEN) socket.send(JSON.stringify(message));
    };
    send({
      type: "snapshot",
      version: deps.version,
      ...(deps.device !== undefined ? { device: deps.device } : {}),
      agents: deps.projection.snapshot(),
      team: deps.team,
      ...(deps.questions !== undefined ? { questions: deps.questions.questions() } : {}),
    });
    const unsubscribe = deps.bus.subscribe((message) => {
      if (message.kind === "agent_changed") send({ type: "agent", agent: message.agent });
    });
    socket.on("close", unsubscribe);

    const questions = deps.questions;
    if (questions === undefined) return;
    socket.on(
      "close",
      questions.subscribe((open) => {
        send({ type: "questions", questions: open });
      }),
    );
    socket.on("message", (data) => {
      const answer = parseAnswer(asText(data));
      if (answer === undefined) return;
      const agentId = questions.questions().find((q) => q.id === answer.id)?.agentId;
      if (agentId !== undefined && questions.answer(answer.id, answer.behavior)) {
        deps.onAnswer?.({ answered: answer.behavior, agentId });
      }
    });
  });
}
