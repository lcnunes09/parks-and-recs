import { isDeviceName, type SeatedMember } from "@parks-and-recs/core";
import {
  isBudget,
  isModelRules,
  isOfficeLine,
  isQuestion,
  type AgentView,
  type Behavior,
  type Budget,
  type ModelRules,
  type OfficeLine,
  type Question,
  type Said,
} from "../office-model/index.ts";
import type { BanterAsk } from "../store/life-store.ts";

/** WebSocket close code the office uses when the key is wrong (see the server's live window). */
export const KEY_REFUSED = 1008;
const FIRST_RETRY_MS = 500;
const MAX_RETRY_MS = 10_000;
/** The office gives the model 10 s; the page waits a little longer, then the meeting ends quietly. */
export const BANTER_WAIT_MS = 12_000;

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
      /** Whether this office is set up to hear the Cloud crew; never the relay's address or keys. */
      readonly cloudCrew?: CloudCrewFlag;
      /** The model rule: your standing approvals and open alerts. Left out by an older office. */
      readonly modelRules?: ModelRules;
    }
  | { readonly type: "model_rules"; readonly modelRules: ModelRules }
  | { readonly type: "agent"; readonly agent: AgentView }
  | { readonly type: "questions"; readonly questions: readonly Question[] }
  | { readonly type: "budget"; readonly budget: Budget }
  /** The relay started or stopped refusing the office's read key. */
  | { readonly type: "cloud_crew"; readonly cloudCrew: CloudCrewFlag }
  | { readonly type: "say"; readonly line: OfficeLine }
  /** The office's answer to a request for model-written lines; no `lines` means none came. */
  | { readonly type: "banter"; readonly id: string; readonly lines?: readonly Said[] };

/** Whether the office listens for the Cloud crew. Only yes or no reaches the page. */
export interface CloudCrewFlag {
  readonly on: boolean;
  /** True only while the relay refuses the office's read key. */
  readonly refused?: boolean;
}

/** Only booleans get through: the page never learns anything else about the relay. */
function cloudCrewFlagOf(value: unknown): CloudCrewFlag | undefined {
  if (!isObject(value) || typeof value.on !== "boolean") return undefined;
  return { on: value.on, ...(value.refused === true ? { refused: true } : {}) };
}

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
const isSaid = (value: unknown): value is Said =>
  isObject(value) && typeof value.speaker === "string" && typeof value.text === "string";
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
    const cloudCrew = cloudCrewFlagOf(message.cloudCrew);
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
      ...(cloudCrew !== undefined ? { cloudCrew } : {}),
      ...(isModelRules(message.modelRules) ? { modelRules: message.modelRules } : {}),
    };
  }
  if (message.type === "model_rules") {
    const modelRules = { approvals: message.approvals, alerts: message.alerts };
    return isModelRules(modelRules) ? { type: "model_rules", modelRules } : undefined;
  }
  if (message.type === "cloud_crew") {
    const cloudCrew = cloudCrewFlagOf(message.cloudCrew);
    return cloudCrew === undefined ? undefined : { type: "cloud_crew", cloudCrew };
  }
  if (message.type === "budget" && isBudget(message.budget))
    return { type: "budget", budget: message.budget };
  if (message.type === "banter" && typeof message.id === "string") {
    const lines = Array.isArray(message.lines)
      ? message.lines.filter(isSaid).map(({ speaker, text }) => ({ speaker, text }))
      : [];
    return lines.length === 0
      ? { type: "banter", id: message.id }
      : { type: "banter", id: message.id, lines };
  }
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
  private asked = 0;
  /** Requests for lines still waiting for the office, by id. */
  private readonly waiting = new Map<string, (lines: readonly Said[] | undefined) => void>();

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
        if (event.type === "banter") {
          // An answer for this window's own request, not news for the store.
          this.waiting.get(event.id)?.(event.lines);
          return;
        }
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
        // Nobody will answer the requests still waiting, so their meetings end quietly.
        for (const finish of [...this.waiting.values()]) finish(undefined);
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
  answer(id: string, behavior: Behavior, always = false): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "answer", id, behavior, ...(always ? { always: true } : {}) }));
    return true;
  }

  /**
   * Approve on a model alert, or Remove on a standing approval (spec: model-rules). The office only accepts an
   * Approve for an alert that is really open. Returns whether it was sent.
   */
  modelAction(action: "approve" | "remove", agentId: string, model: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(
      JSON.stringify({ type: action === "approve" ? "model_approve" : "model_remove", agentId, model }),
    );
    return true;
  }

  /**
   * Asks the office for model-written lines for a meeting that just started, or for an invite. Resolves with the lines, or with
   * undefined (the meeting ends quietly) when the window is not live, the office says no, or no answer comes in time.
   */
  banter(ask: BanterAsk): Promise<readonly Said[] | undefined> {
    const socket = this.socket;
    if (!this.live || socket === undefined) return Promise.resolve(undefined);
    this.asked += 1;
    const id = `b${String(this.asked)}`;
    return new Promise((resolve) => {
      const finish = (lines: readonly Said[] | undefined) => {
        if (!this.waiting.delete(id)) return;
        cancel();
        resolve(lines);
      };
      this.waiting.set(id, finish);
      const cancel = this.deps.schedule(() => {
        finish(undefined);
      }, BANTER_WAIT_MS);
      socket.send(JSON.stringify({ type: "banter", id, ...ask }));
    });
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
