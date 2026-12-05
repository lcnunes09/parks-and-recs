import { isDeviceName, type SeatedMember } from "@parks-and-recs/core";
import {
  isBudget,
  isOfficeLine,
  isQuestion,
  type AgentView,
  type Behavior,
  type Budget,
  type OfficeLine,
  type Question,
} from "../office-model/index.ts";

/** WebSocket close code the office uses when the key is wrong (see the server's live window). */
export const KEY_REFUSED = 1008;
const FIRST_RETRY_MS = 500;
const MAX_RETRY_MS = 10_000;

export type ConnectionStatus = "connecting" | "live" | "offline" | "no-key";

export type ConnectionEvent =
  | { readonly type: "status"; readonly status: ConnectionStatus }
  | {
      readonly type: "snapshot";
      /** Which release the office is, such as "v0.7.0", or "dev". Left out by an older office. */
      readonly version?: string;
      /** This computer's name, when the office shares with your other computers (one-office). */
      readonly device?: string;
      readonly agents: readonly AgentView[];
      readonly team: readonly SeatedMember[];
      /** Open approvals you may answer here; only when answering from the office is on. */
      readonly questions?: readonly Question[];
      /** The office's own token budget (numbers only). Left out by an older office. */
      readonly budget?: Budget;
    }
  | { readonly type: "agent"; readonly agent: AgentView }
  | { readonly type: "questions"; readonly questions: readonly Question[] }
  | { readonly type: "budget"; readonly budget: Budget }
  | { readonly type: "say"; readonly line: OfficeLine };

/** The few things this class needs from a WebSocket, so tests can use a fake (Interface Segregation). */
export interface SocketHandlers {
  onOpen(): void;
  onMessage(text: string): void;
  onClose(code: number): void;
}
export interface Socket {
  send(text: string): void;
  close(): void;
}
export type OpenSocket = (url: string, handlers: SocketHandlers) => Socket;

export interface OfficeConnectionDeps {
  readonly url: string;
  readonly keys: { key(): string | undefined; forget(): void };
  readonly open: OpenSocket;
  /** Runs `run` after `ms`; returns a function that cancels it. Injected so tests control time. */
  readonly schedule: (run: () => void, ms: number) => () => void;
  /** A number in [0, 1). Injected (seeded in tests) so the retry jitter is repeatable. */
  readonly random: () => number;
  readonly onEvent: (event: ConnectionEvent) => void;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
/** Only a release tag or "dev" is shown, so the title can never carry anything else. */
const isVersion = (value: unknown): value is string =>
  typeof value === "string" && /^(v\d{1,4}\.\d{1,4}\.\d{1,4}|dev)$/.test(value);
const isAgent = (value: unknown): value is AgentView =>
  isObject(value) && typeof value.agentId === "string" && typeof value.state === "string";

/**
 * Turns one message from the office into an event, or nothing if it is not one we know. Text from the office
 * is only ever shown as text (React escapes it), so a light shape check is enough here.
 */
export function parseMessage(text: string): ConnectionEvent | undefined {
  let message: unknown;
  try {
    message = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isObject(message)) return undefined;
  if (message.type === "snapshot" && Array.isArray(message.agents) && Array.isArray(message.team)) {
    return {
      type: "snapshot",
      ...(isVersion(message.version) ? { version: message.version } : {}),
      ...(typeof message.device === "string" && isDeviceName(message.device)
        ? { device: message.device }
        : {}),
      agents: message.agents.filter(isAgent),
      team: (message.team as unknown[]).filter(
        (m): m is SeatedMember => isObject(m) && typeof m.agentId === "string" && typeof m.seat === "number",
      ),
      ...(Array.isArray(message.questions) ? { questions: message.questions.filter(isQuestion) } : {}),
      ...(isBudget(message.budget) ? { budget: message.budget } : {}),
    };
  }
  if (message.type === "budget" && isBudget(message.budget))
    return { type: "budget", budget: message.budget };
  if (message.type === "say") {
    const line = { from: message.from, text: message.text, kind: message.kind };
    return isOfficeLine(line) ? { type: "say", line } : undefined;
  }
  if (message.type === "questions" && Array.isArray(message.questions)) {
    return { type: "questions", questions: message.questions.filter(isQuestion) };
  }
  if (message.type === "agent" && isAgent(message.agent)) return { type: "agent", agent: message.agent };
  return undefined;
}

/**
 * Keeps the window connected to the office: sends the key first, passes on the picture and each change,
 * and reconnects with growing pauses if the office goes away. A refused key stops it for good.
 */
export class OfficeConnection {
  private readonly deps: OfficeConnectionDeps;
  private socket: Socket | undefined;
  private cancelRetry: (() => void) | undefined;
  private failures = 0;
  private stopped = false;
  private live = false;

  constructor(deps: OfficeConnectionDeps) {
    this.deps = deps;
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    this.cancelRetry?.();
    this.cancelRetry = undefined;
    this.socket?.close();
    this.socket = undefined;
  }

  private connect(): void {
    const key = this.deps.keys.key();
    if (key === undefined) {
      this.emitStatus("no-key");
      return;
    }
    this.emitStatus(this.failures === 0 ? "connecting" : "offline");
    this.socket = this.deps.open(this.deps.url, {
      onOpen: () => {
        this.socket?.send(key);
      },
      onMessage: (text) => {
        const event = parseMessage(text);
        if (event === undefined) return;
        if (event.type === "snapshot") {
          this.failures = 0;
          this.live = true;
          this.emitStatus("live");
        }
        this.deps.onEvent(event);
      },
      onClose: (code) => {
        this.socket = undefined;
        this.live = false;
        if (this.stopped) return;
        if (code === KEY_REFUSED) {
          this.deps.keys.forget();
          this.emitStatus("no-key");
          return;
        }
        this.failures += 1;
        this.emitStatus("offline");
        this.cancelRetry = this.deps.schedule(() => {
          this.cancelRetry = undefined;
          this.connect();
        }, this.retryDelay());
      },
    });
  }

  /**
   * Sends your Approve or Deny for an open question. Only on a live connection, which has already proved it has the
   * key; otherwise nothing is sent and Claude Code still asks you. Returns whether it was sent.
   */
  answer(id: string, behavior: Behavior): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "answer", id, behavior }));
    return true;
  }

  /** 0.5 s, 1 s, 2 s … up to 10 s, each shortened by up to half at random so many windows do not retry together. */
  private retryDelay(): number {
    const base = Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** (this.failures - 1));
    return Math.round(base * (1 - this.deps.random() / 2));
  }

  private emitStatus(status: ConnectionStatus): void {
    this.deps.onEvent({ type: "status", status });
  }
}
