import type { SeatedMember } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { OfficeProjection } from "../projection/office-projection.ts";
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
    });
    const unsubscribe = deps.bus.subscribe((message) => {
      if (message.kind === "agent_changed") send({ type: "agent", agent: message.agent });
    });
    socket.on("close", unsubscribe);
  });
}
