import {
  CEO_VISITS,
  MODEL_NAME,
  MODEL_TOOL,
  type CeoPlace,
  type ChatLine,
  type LifeView,
  type SaidLine,
  type SeatedMember,
} from "@parks-and-recs/core";
import type { BanterRequest } from "../budget/fun-desk.ts";
import { OFF, type BudgetReport } from "../budget/report.ts";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { WalkTo } from "../life/office-life.ts";
import type { ModelRules } from "../models/model-rules.ts";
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
  /** Model-written banter, when the fun budget is on. Left out, every request is answered "none". */
  readonly fun?: { banter(request: BanterRequest): Promise<readonly SaidLine[] | undefined> };
  /** The Tokens tab's numbers. Left out, the fun budget is off. */
  readonly budget?: () => BudgetReport;
  /** Whether office.env names a Cloud crew relay. Only this yes/no reaches the page, never the address or keys. */
  readonly cloudCrew?: boolean;
  /** Whether the relay refuses the office's read key right now. Only this yes/no reaches the page. */
  readonly relayRefused?: () => boolean;
  /** The office's own life: what a window that just opened draws, and where to send your walks. */
  readonly life?: { view(): LifeView; walk(to: WalkTo): void };
  /** Today's chat, kept by the office: the newest lines for a window that just opened. */
  readonly chat?: { newest(): readonly ChatLine[] };
  /** The model rule: approvals and alerts, and the owner's Approve and Remove. */
  readonly modelRules?: Pick<ModelRules, "view" | "approveAlert" | "approveAsked" | "remove">;
}

/** How far from the middle of the office a walk may aim: the grounds, with room to spare. Further is ignored. */
const FARTHEST = 100;
/** One walk per window per quarter second at most: nobody clicks faster, so more is noise. */
const WALK_EVERY_MS = 250;

const onTheGrounds = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= FARTHEST;

/**
 * Your click on the floor or on one of your places: the one thing about life a window may send. Only two plain
 * numbers on the grounds, or a known place name, get through; anything else is ignored.
 */
export function parseWalk(text: string): WalkTo | undefined {
  const message = parseJson(text);
  if (message?.type !== "walk") return undefined;
  const { to, place } = message;
  if (typeof place === "string")
    return Object.hasOwn(CEO_VISITS, place) ? { place: place as CeoPlace } : undefined;
  if (typeof to !== "object" || to === null) return undefined;
  const { x, z } = to as Record<string, unknown>;
  return onTheGrounds(x) && onTheGrounds(z) ? { to: { x, z } } : undefined;
}

/** What the Cloud crew panel needs: on or off, and `refused: true` only while the relay refuses the read key. */
function cloudCrewFlag(deps: Pick<LiveWindowDeps, "cloudCrew" | "relayRefused">): {
  readonly on: boolean;
  readonly refused?: true;
} {
  return { on: deps.cloudCrew === true, ...(deps.relayRefused?.() === true ? { refused: true } : {}) };
}

/** Your answer to an open question, one of the few messages a window may send after the key. */
export function parseAnswer(
  text: string,
): { readonly id: string; readonly behavior: Behavior; readonly always?: true } | undefined {
  const message = parseJson(text);
  if (message === undefined) return undefined;
  const { type, id, behavior, always } = message;
  if (type !== "answer" || typeof id !== "string" || id.length > 64) return undefined;
  if (behavior !== "allow" && behavior !== "deny") return undefined;
  // "Always for <name>" is an Approve that also keeps a standing approval; it never goes with Deny.
  if (always !== undefined && (always !== true || behavior !== "allow")) return undefined;
  return { id, behavior, ...(always === true ? { always } : {}) };
}

function parseJson(text: string): Record<string, unknown> | undefined {
  try {
    const message: unknown = JSON.parse(text);
    return typeof message === "object" && message !== null ? (message as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** An agent id as the roster and the notes write it. */
export const AGENT_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** The owner pressed Approve on a model alert, or Remove on a standing approval. Anything else is ignored. */
export function parseModelAction(
  text: string,
): { readonly action: "approve" | "remove"; readonly agentId: string; readonly model: string } | undefined {
  const message = parseJson(text);
  if (message === undefined) return undefined;
  const { type, agentId, model } = message;
  const action = type === "model_approve" ? "approve" : type === "model_remove" ? "remove" : undefined;
  if (action === undefined || typeof agentId !== "string" || !AGENT_ID.test(agentId)) return undefined;
  if (typeof model !== "string" || !MODEL_NAME.test(model)) return undefined;
  return { action, agentId, model };
}

const REQUEST_ID = /^[A-Za-z0-9-]{1,64}$/;
const SPOT = /^[\p{L} ]{1,24}$/u;
const MOOD = /^[a-z]{1,16}$/;
const isWords = (value: unknown, min: number, max: number): value is string[] =>
  Array.isArray(value) &&
  value.length >= min &&
  value.length <= max &&
  value.every((item) => typeof item === "string" && item.length <= 128);

/**
 * A window asking for model-written lines for a conversation or an invite it is starting. Only plain words reach
 * the prompt: the spot's label and mood words; speakers are checked against the roster by the caller. The page
 * sends no line and no time of day: the model writes every line, and the office reads its own clock.
 */
export function parseBanter(
  text: string,
): { readonly id: string; readonly request: BanterRequest } | undefined {
  const message = parseJson(text);
  if (message === undefined) return undefined;
  const { type, id, spot, speakers, moods, invite } = message;
  if (type !== "banter" || typeof id !== "string" || !REQUEST_ID.test(id)) return undefined;
  if (typeof spot !== "string" || !SPOT.test(spot)) return undefined;
  if (!isWords(speakers, 2, 4) || !isWords(moods, speakers.length, speakers.length)) return undefined;
  if (!moods.every((mood) => MOOD.test(mood))) return undefined;
  if (invite !== undefined && (invite !== true || speakers.length !== 2)) return undefined;
  return { id, request: { speakers, moods, place: spot, ...(invite === true ? { invite } : {}) } };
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
      budget: deps.budget?.() ?? OFF,
      cloudCrew: cloudCrewFlag(deps),
      ...(deps.life !== undefined ? { life: deps.life.view() } : {}),
      ...(deps.chat !== undefined ? { chat: deps.chat.newest() } : {}),
      ...(deps.modelRules !== undefined ? { modelRules: deps.modelRules.view() } : {}),
    });
    const unsubscribe = deps.bus.subscribe((message) => {
      if (message.kind === "agent_changed") send({ type: "agent", agent: message.agent });
      if (message.kind === "office_said") send({ type: "say", ...message.line });
      if (message.kind === "budget_changed") send({ type: "budget", budget: deps.budget?.() ?? OFF });
      if (message.kind === "cloud_crew_changed") send({ type: "cloud_crew", cloudCrew: cloudCrewFlag(deps) });
      if (message.kind === "life_lived") send({ type: "life", life: message.life });
      if (message.kind === "chat_said") send({ type: "chat", line: message.line });
      if (message.kind === "model_rules_changed" && deps.modelRules !== undefined) {
        send({ type: "model_rules", ...deps.modelRules.view() });
      }
    });
    socket.on("close", unsubscribe);

    const questions = deps.questions;
    if (questions !== undefined) {
      socket.on(
        "close",
        questions.subscribe((open) => {
          send({ type: "questions", questions: open });
        }),
      );
    }

    // After the key, a window may send only these; anything else is ignored.
    const roster = new Set(deps.team.map((member) => member.agentId));
    let asking = false;
    const banter = async (id: string, request: BanterRequest): Promise<void> => {
      const known = request.speakers.every((speaker) => roster.has(speaker));
      if (asking || !known || deps.fun === undefined) {
        send({ type: "banter", id, none: true });
        return;
      }
      asking = true;
      try {
        const lines = await deps.fun.banter(request);
        send(lines === undefined ? { type: "banter", id, none: true } : { type: "banter", id, lines });
      } finally {
        asking = false;
      }
    };
    let lastWalk = -Infinity;
    socket.on("message", (data) => {
      const text = asText(data);
      const answer = questions === undefined ? undefined : parseAnswer(text);
      if (answer !== undefined && questions !== undefined) {
        const asked = questions.questions().find((q) => q.id === answer.id);
        if (asked !== undefined && questions.answer(answer.id, answer.behavior)) {
          // "Always for <name>" on a model question: the agent may use that model from now on.
          if (answer.always === true && asked.tool === MODEL_TOOL) {
            deps.modelRules?.approveAsked(asked.agentId, asked.preview);
          }
          deps.onAnswer?.({ answered: answer.behavior, agentId: asked.agentId });
        }
        return;
      }
      const modelAction = deps.modelRules === undefined ? undefined : parseModelAction(text);
      if (modelAction !== undefined && deps.modelRules !== undefined) {
        // Both refuse quietly when there is nothing to approve or remove; the window gets the new view on change.
        if (modelAction.action === "approve")
          deps.modelRules.approveAlert(modelAction.agentId, modelAction.model);
        else deps.modelRules.remove(modelAction.agentId, modelAction.model);
        return;
      }
      const asked = parseBanter(text);
      if (asked !== undefined) void banter(asked.id, asked.request);
      const walk = deps.life === undefined ? undefined : parseWalk(text);
      if (walk !== undefined && Date.now() - lastWalk >= WALK_EVERY_MS) {
        lastWalk = Date.now();
        deps.life?.walk(walk);
      }
    });
  });
}
