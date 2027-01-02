import {
  type LocalFunSettings,
  type LocalMode,
  type ApprovalScope,
  AGENT_SLUG,
  checkWalk,
  MODEL_NAME,
  MODEL_TOOL,
  parseAlerts,
  parseHireAction,
  isFeatureName,
  roleOfKey,
  STAGES,
  type ChatLine,
  type HireAction,
  type Stage,
  type LifeView,
  type NeedsYouAlerts,
  type SeatedMember,
  type PlanView,
  type PullRequestReading,
  type WalkTo,
  type WorkView,
  type LibraryAddressView,
  type RequestAction,
} from "@parks-and-recs/core";
import { OFF, type BudgetReport } from "../budget/report.ts";
import type { EventBus } from "../bus/event-bus.ts";
import type { DesksView } from "../seats/office-desks.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { AlertSettings } from "../alerts/alert-settings.ts";
import type { FeatureDesk } from "../work/feature-desk.ts";
import { applyHireAction, type HiresPort } from "../hires/hire-action.ts";
import { parseReleasePress, type Releases } from "../release/releases.ts";
import type { ProjectNameSettings } from "../project-names/project-names.ts";
import type { AgentDraft, AgentLibrary } from "../agent-library/agent-library.ts";
import type { ConnectionSettings } from "../connections/connection-settings.ts";
import type { ModelRules } from "../models/model-rules.ts";
import type { OfficeProjection } from "../projection/office-projection.ts";
import type { Behavior, QuestionDesk } from "../questions/question-desk.ts";
import type { MakeWhat, OfficeCodeCard } from "../join/office-code-card.ts";
import type { LocalFun } from "../local-fun/local-fun.ts";
import { tokenMatches } from "./token-check.ts";
import type { FreeTimeView } from "../free-time/free-time.ts";
import { parseDiaryClear, parseRequestAction } from "./free-time-messages.ts";

/** WebSocket close code for "policy violation": used for every refusal, with the same reason. */
export const NOT_ALLOWED_CLOSE_CODE = 1008;
/**
 * Close code for "no key arrived in time" (the 4000s are free for an application's own use). It is kept apart from
 * 1008 on purpose: a slow page can send its key late, and the page forgets its key only when told the key is wrong.
 * The window is still closed and told nothing, so it fails closed as before.
 */
export const KEY_TOO_SLOW_CLOSE_CODE = 4008;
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

/**
 * What a window may do with free-time choices: read the log, answer a request, clear a diary. It cannot ask the
 * model for anything: the office asks for itself, a little before a break (see `office-life.ts`).
 */
export interface FreeTimePort {
  view(): FreeTimeView;
  act(id: string, action: RequestAction): void;
  clearDiary(agent: string): void;
}

export interface LiveWindowDeps {
  readonly token: string;
  readonly projection: OfficeProjection;
  readonly team: readonly SeatedMember[];
  /** Everyone's desk and the built places (bigger-office). Left out, windows are told none. */
  readonly desks?: { view(): DesksView };
  readonly bus: EventBus<OfficeMessage>;
  readonly authTimeoutMs: number;
  /** Which release this office is, such as "v0.7.0" ("dev" when run from a clone), shown beside the office name. */
  readonly version: string;
  /** This computer's name, when the office shares with your other computers (one-office). */
  readonly device?: string;
  /** Rosa's releases. Only a window can press Release, Not now, Check again or edit (never an HTTP route). */
  readonly releases?: Releases;
  /** Hired agents and waiting introductions. Only a window can hire, decline, rename, or let go. */
  readonly hires?: HiresPort;
  /** Open approvals the window may answer, when answering from the office is on. */
  readonly questions?: QuestionDesk;
  /** Free-time choices (local-free-time-choices). Left out, the window's wishes are ignored. */
  readonly freeTime?: FreeTimePort;
  /** Called after an answer was taken, for the office's log. */
  readonly onAnswer?: (line: { readonly answered: Behavior; readonly agentId: string }) => void;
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
  /** Work tokens per agent, today and this week (show-work-tokens). Left out, the page shows none. */
  readonly work?: () => WorkView;
  /** The plan meter: whether the office's status line is on here, and its last reading (show-work-tokens). */
  readonly plan?: () => PlanView;
  /** The model rule: approvals and alerts, and the owner's Approve and Remove. */
  readonly modelRules?: Pick<ModelRules, "view" | "approveNote" | "approveAsked" | "remove">;
  /** Your feature approvals and thread names (work-pipeline). Left out, windows get no features and cannot approve. */
  readonly features?: Pick<FeatureDesk, "approve" | "name" | "chooseRole">;
  /** What the office can read of pull requests (read-pr-state-for-phases). Left out, windows are told nothing. */
  readonly pullRequests?: () => PullRequestReading;
  /** Your "Needs you alerts" switches, kept by the office for every window (spec: needs-you-alert). */
  readonly alerts?: Pick<AlertSettings, "view" | "set">;
  /** The names you gave projects, kept by the office for every window (spec: tidy-office-panels). */
  readonly projectNames?: Pick<
    ProjectNameSettings,
    "view" | "rename" | "aliases" | "showUnder" | "hidden" | "setHidden"
  >;
  /** What is and is not connected, and the environments you named (connect-every-project). */
  readonly connections?: Pick<ConnectionSettings, "view" | "addEnvironment">;
  /** The agent library as the Details page reads it: cards for the list, one agent's words for its pop-up. */
  readonly library?: Pick<
    AgentLibrary,
    "cards" | "detail" | "save" | "createNamed" | "useDefault" | "restore" | "historyView"
  >;
  /** The shared library address: read it, or make a new one (the old one stops). Left out, windows get none. */
  readonly libraryAddress?: {
    readonly read: () => Promise<LibraryAddressView>;
    readonly replace: () => Promise<LibraryAddressView>;
  };
  /** Each library agent's current version by name, so a row can say a newer one exists (shared-agent-library). */
  readonly agentVersions?: () => Record<string, number>;
  /** The office code: the card, the requests to join and the owner's answers (join-with-office-code). */
  readonly officeCode?: Pick<OfficeCodeCard, "view" | "reveal" | "answer" | "setApproval" | "make">;
  /** Local fun's switches and card (local-fun-writer). Only the three switches and Check reach it from a window. */
  readonly localFun?: Pick<LocalFun, "view" | "change" | "check">;
}

/**
 * The owner's Local fun switches: on, mode, free-time choices and counting requests, nothing else. The service address and model are
 * never set from a window (they live in office.env), so an unknown key voids the whole message.
 */
export function parseLocalFunChange(text: string): Partial<LocalFunSettings> | undefined {
  const message = parseJson(text);
  if (message?.type !== "local_fun_change") return undefined;
  const change = message.change;
  if (typeof change !== "object" || change === null || Array.isArray(change)) return undefined;
  const { on, mode, choices, countRequests, ...rest } = change as Record<string, unknown>;
  if (Object.keys(rest).length > 0) return undefined;
  const out: { on?: boolean; mode?: LocalMode; choices?: boolean; countRequests?: boolean } = {};
  if (on !== undefined) {
    if (typeof on !== "boolean") return undefined;
    out.on = on;
  }
  if (choices !== undefined) {
    if (typeof choices !== "boolean") return undefined;
    out.choices = choices;
  }
  if (countRequests !== undefined) {
    if (typeof countRequests !== "boolean") return undefined;
    out.countRequests = countRequests;
  }
  if (mode !== undefined) {
    if (mode !== "backup" && mode !== "replace") return undefined;
    out.mode = mode;
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

/** One walk per window per quarter second at most: nobody clicks faster, so more is noise. */
const WALK_EVERY_MS = 250;

/**
 * Your click on the floor or on one of your places: the one thing about life a window may send. Only two plain
 * numbers on the grounds, or a known place name, get through; anything else is ignored.
 */
export function parseWalk(text: string): WalkTo | undefined {
  const message = parseJson(text);
  if (message?.type !== "walk") return undefined;
  return checkWalk(message);
}

/** What the Cloud crew panel needs: on or off, and `refused: true` only while the relay refuses the read key. */
function cloudCrewFlag(deps: Pick<LiveWindowDeps, "cloudCrew" | "relayRefused">): {
  readonly on: boolean;
  readonly refused?: true;
} {
  return { on: deps.cloudCrew === true, ...(deps.relayRefused?.() === true ? { refused: true } : {}) };
}

/**
 * Your answer to an open question, one of the few messages a window may send after the key. `allowFor: "thread"`
 * is "Allow <model> for this thread" on a helper question: a yes that also keeps a thread approval. It never goes
 * with a no.
 */
export function parseAnswer(
  text: string,
): { readonly id: string; readonly behavior: Behavior; readonly allowFor?: "thread" } | undefined {
  const message = parseJson(text);
  if (message === undefined) return undefined;
  const { type, id, behavior, allowFor } = message;
  if (type !== "answer" || typeof id !== "string" || id.length > 64) return undefined;
  if (behavior !== "allow" && behavior !== "deny") return undefined;
  if (allowFor !== undefined && (allowFor !== "thread" || behavior !== "allow")) return undefined;
  return { id, behavior, ...(allowFor === "thread" ? { allowFor } : {}) };
}

function parseJson(text: string): Record<string, unknown> | undefined {
  try {
    const message: unknown = JSON.parse(text);
    return typeof message === "object" && message !== null ? (message as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** Your owner action on a waiting introduction or hired teammate from a live office window. */
export function parseHireActionMessage(
  text: string,
): { readonly agentId: string; readonly action: HireAction } | undefined {
  const message = parseJson(text);
  if (message?.type !== "hire_action") return undefined;
  const { agentId, action } = message;
  if (typeof agentId !== "string" || !AGENT_ID.test(agentId)) return undefined;
  const parsed = parseHireAction(action);
  return parsed === undefined ? undefined : { agentId, action: parsed };
}

/** An agent id as the roster and the notes write it. */
export const AGENT_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

const SCOPES: ReadonlySet<unknown> = new Set(["thread", "project", "agent"]);
/** A thread id or a project name as the office writes them: plain, short, no markup. */
const PLAIN_KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
export const isPlainKey = (value: unknown): value is string =>
  typeof value === "string" && PLAIN_KEY.test(value);

export type ModelAction =
  | {
      readonly action: "approve";
      readonly agentId: string;
      readonly model: string;
      readonly scope: ApprovalScope;
    }
  | {
      readonly action: "remove";
      readonly scope: ApprovalScope;
      readonly key: string;
      readonly model: string;
    };

/**
 * The owner pressed an "Allow <model> for ..." button on a note, or Remove on a standing approval. An approve names
 * the teammate and model of a note and how far it reaches; the office finds the thread or project itself. Anything
 * else is ignored.
 */
export function parseModelAction(text: string): ModelAction | undefined {
  const message = parseJson(text);
  if (message === undefined) return undefined;
  const { type, agentId, model, scope, key } = message;
  if (typeof model !== "string" || !MODEL_NAME.test(model)) return undefined;
  if (!SCOPES.has(scope)) return undefined;
  const reach = scope as ApprovalScope;
  if (type === "model_approve") {
    if (typeof agentId !== "string" || !AGENT_ID.test(agentId)) return undefined;
    return { action: "approve", agentId, model, scope: reach };
  }
  if (type === "model_remove" && isPlainKey(key)) return { action: "remove", scope: reach, key, model };
  return undefined;
}

/**
 * The two free-time messages from a window: the owner's answer to a request and a confirmed "Clear diary". They only
 * change the office's own notes. Returns true when the message was one of them.
 */
function handleFreeTime(freeTime: FreeTimePort, text: string): boolean {
  const action = parseRequestAction(text);
  if (action !== undefined) {
    freeTime.act(action.id, action.action);
    return true;
  }
  const agent = parseDiaryClear(text);
  if (agent !== undefined) {
    freeTime.clearDiary(agent);
    return true;
  }
  return false;
}

/** Your four "Needs you alerts" switches, from your card. Anything but exactly four true/false values is ignored. */
export function parseAlertsMessage(text: string): NeedsYouAlerts | undefined {
  const message = parseJson(text);
  return message?.type === "alerts" ? parseAlerts(message.alerts) : undefined;
}

/** A project or thread id as notes write it. */
const NOTE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

/** Your tap on "approve" for a feature's finished stage. The last stage has nothing to approve. */
export function parseFeatureApproval(
  text: string,
): { readonly project: string; readonly feature: string; readonly stage: Stage } | undefined {
  const message = parseJson(text);
  if (message?.type !== "feature_approve") return undefined;
  const { project, feature, stage } = message;
  if (typeof project !== "string" || !NOTE_ID.test(project)) return undefined;
  if (typeof feature !== "string" || !isFeatureName(feature)) return undefined;
  const known = STAGES.find((s) => s === stage);
  return known === undefined || known === "ship" ? undefined : { project, feature, stage: known };
}

/** Your name for the feature of the thread a teammate's card is about; an empty name takes the name away. */
export function parseFeatureName(
  text: string,
): { readonly agentId: string; readonly feature: string | undefined } | undefined {
  const message = parseJson(text);
  if (message?.type !== "feature_name") return undefined;
  const { agentId, feature } = message;
  if (typeof agentId !== "string" || !NOTE_ID.test(agentId)) return undefined;
  if (feature === "") return { agentId, feature: undefined };
  return typeof feature === "string" && isFeatureName(feature) ? { agentId, feature } : undefined;
}

/** Your choice of a role for a thread that named none: a thread id as notes write it, and a role from the closed list. */
export function parseRoleChoice(
  text: string,
): { readonly sessionId: string; readonly role: string } | undefined {
  const message = parseJson(text);
  if (message?.type !== "role_choose") return undefined;
  const { sessionId, role } = message;
  if (typeof sessionId !== "string" || !NOTE_ID.test(sessionId)) return undefined;
  return typeof role === "string" && roleOfKey(role) !== undefined ? { sessionId, role } : undefined;
}

/** Your tap on "Add to my list" or a name you typed for a cloud environment: only a short plain string gets through. */
export function parseEnvironmentAdd(text: string): string | undefined {
  const message = parseJson(text);
  if (message?.type !== "environment_add") return undefined;
  const { name } = message;
  return typeof name === "string" && name.length > 0 && name.length <= 100 ? name : undefined;
}

/** Your new name for a project (empty clears it). Anything but two plain strings is ignored. */
export function parseRenameMessage(text: string): { project: string; name: string } | undefined {
  const message = parseJson(text);
  if (message?.type !== "rename_project") return undefined;
  const { project, name } = message;
  if (typeof project !== "string" || typeof name !== "string") return undefined;
  if (project.length === 0 || project.length > 200 || name.length > 200) return undefined;
  return { project, name };
}

/** Your choice to hide or restore a project on the Projects tab. */
export function parseHideProjectMessage(
  text: string,
): { readonly project: string; readonly hidden: boolean } | undefined {
  const message = parseJson(text);
  if (message?.type !== "project_hide") return undefined;
  const { project, hidden } = message;
  if (typeof project !== "string" || typeof hidden !== "boolean") return undefined;
  if (project.length === 0 || project.length > 200) return undefined;
  return { project, hidden };
}

/** Your choice to show a project under another (an empty target undoes it). Anything but two plain strings is ignored. */
export function parseShowUnderMessage(text: string): { project: string; target: string } | undefined {
  const message = parseJson(text);
  if (message?.type !== "show_project_under") return undefined;
  const { project, target } = message;
  if (typeof project !== "string" || typeof target !== "string") return undefined;
  if (project.length === 0 || project.length > 200 || target.length > 200) return undefined;
  return { project, target };
}

const JOIN_ID = /^[0-9a-f]{32}$/;

/** Your Approve or Refuse on a request to join your office. */
export function parseJoinAnswer(
  text: string,
): { readonly id: string; readonly answer: "approve" | "refuse" } | undefined {
  const message = parseJson(text);
  if (message?.type !== "join_answer") return undefined;
  const { id, answer } = message;
  if (typeof id !== "string" || !JOIN_ID.test(id)) return undefined;
  return answer === "approve" || answer === "refuse" ? { id, answer } : undefined;
}

/** "Ask me before a computer joins": a plain true or false. */
export function parseJoinApproval(text: string): boolean | undefined {
  const message = parseJson(text);
  return message?.type === "join_approval" && typeof message.on === "boolean" ? message.on : undefined;
}

/** Make a new code, or change the keys: the only two things a window may ask to be made. */
export function parseCodeMake(text: string): MakeWhat | undefined {
  const message = parseJson(text);
  if (message?.type !== "code_make") return undefined;
  return message.what === "new" || message.what === "change-keys" ? message.what : undefined;
}

const asText = (data: unknown): string => (Buffer.isBuffer(data) ? data.toString("utf8") : "");

/**
 * One open office window. Browsers cannot add headers to WebSockets, so the window proves it has the
 * key with its first message. Until then it receives nothing; a wrong or late key closes it.
 */
/** What the editor sends: only these fields, as plain text, numbers and switches. The library checks the words. */
function parseDraft(value: unknown): (AgentDraft & { name?: string }) | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const d = value as Record<string, unknown>;
  const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
  if (!text(d["short"], 400) || !text(d["description"], 2_000) || !text(d["rules"], 20_000)) return undefined;
  if (typeof d["shared"] !== "boolean") return undefined;
  const projects = d["projects"];
  if (!Array.isArray(projects) || projects.length > 50 || !projects.every((p) => text(p, 200)))
    return undefined;
  if (d["model"] !== undefined && !text(d["model"], 100)) return undefined;
  if (d["name"] !== undefined && !text(d["name"], 200)) return undefined;
  return {
    short: d["short"],
    description: d["description"],
    rules: d["rules"],
    shared: d["shared"],
    projects: projects,
    ...(d["model"] === undefined ? {} : { model: d["model"] }),
    ...(d["name"] === undefined ? {} : { name: d["name"] }),
  };
}

type LibraryRequest =
  | { readonly action: "save"; readonly slug: string; readonly draft: AgentDraft }
  | { readonly action: "create"; readonly draft: AgentDraft & { name: string } }
  | { readonly action: "default"; readonly slug: string }
  | {
      readonly action: "restore";
      readonly slug: string;
      readonly version: number;
      readonly shipped: boolean;
    };

/** `library_save`, `library_create` or `library_default`; anything else is nothing. */
function parseLibraryRequest(text: string): LibraryRequest | undefined {
  const message = parseJson(text);
  if (message === undefined) return undefined;
  const slug = typeof message.slug === "string" && AGENT_SLUG.test(message.slug) ? message.slug : undefined;
  if (message.type === "library_default" && slug !== undefined) return { action: "default", slug };
  const version = message.version;
  if (
    message.type === "library_restore" &&
    slug !== undefined &&
    typeof version === "number" &&
    Number.isInteger(version) &&
    version >= 1 &&
    version <= 1_000_000
  )
    return { action: "restore", slug, version, shipped: message.shipped === true };
  const draft = parseDraft(message.draft);
  if (draft === undefined) return undefined;
  // A save never carries a name: only a new agent is named.
  if (message.type === "library_save" && slug !== undefined) {
    const { name: _ignored, ...words } = draft;
    return { action: "save", slug, draft: words };
  }
  if (message.type === "library_create" && draft.name !== undefined)
    return { action: "create", draft: { ...draft, name: draft.name } };
  return undefined;
}

/** `{"type":"library_address"}` asks for the address; `library_address_replace` makes a new one. */
function parseAddressAsk(text: string): "read" | "replace" | undefined {
  const type = parseJson(text)?.type;
  return type === "library_address" ? "read" : type === "library_address_replace" ? "replace" : undefined;
}

/** `{"type":"library_history","slug":"builder"}`: which agent's kept versions the window wants. */
function parseLibraryHistory(text: string): string | undefined {
  const message = parseJson(text);
  return message?.type === "library_history" &&
    typeof message.slug === "string" &&
    AGENT_SLUG.test(message.slug)
    ? message.slug
    : undefined;
}

/** `{"type":"library_open","slug":"builder"}`: which agent's pop-up the window opened. Anything else is nothing. */
function parseLibraryOpen(text: string): string | undefined {
  const message = parseJson(text);
  return message?.type === "library_open" && typeof message.slug === "string" && AGENT_SLUG.test(message.slug)
    ? message.slug
    : undefined;
}

/** The key is short; a longer first message is never one. */
const FIRST_MESSAGE_MAX = 1024;

export function handleLiveWindow(socket: LiveSocket, deps: LiveWindowDeps): void {
  const refuse = (): void => {
    socket.close(NOT_ALLOWED_CLOSE_CODE, "not allowed");
  };
  const timer = setTimeout(() => {
    socket.close(KEY_TOO_SLOW_CLOSE_CODE, "key too slow");
  }, deps.authTimeoutMs);
  socket.on("close", () => {
    clearTimeout(timer);
  });

  socket.once("message", (data) => {
    clearTimeout(timer);
    // The first message is only the key: anything longer than 1 KB is refused before it is even compared.
    const first = asText(data);
    if (first.length > FIRST_MESSAGE_MAX || !tokenMatches(first, deps.token)) {
      refuse();
      return;
    }

    const send = (message: object): void => {
      if (socket.readyState === OPEN) socket.send(JSON.stringify(message));
    };
    /** The agent whose pop-up this window last opened, so a change elsewhere can refresh it. */
    let openedAgent: string | undefined;
    send({
      type: "snapshot",
      version: deps.version,
      ...(deps.device !== undefined ? { device: deps.device } : {}),
      agents: deps.projection.snapshot(),
      projects: deps.projection.projects(),
      team: deps.team,
      ...(deps.desks !== undefined ? { desks: deps.desks.view() } : {}),
      ...(deps.questions !== undefined ? { questions: deps.questions.questions() } : {}),
      ...(deps.releases !== undefined ? { releases: deps.releases.view() } : {}),
      ...(deps.hires !== undefined ? { hires: deps.hires.view() } : {}),
      budget: deps.budget?.() ?? OFF,
      cloudCrew: cloudCrewFlag(deps),
      ...(deps.life !== undefined ? { life: deps.life.view() } : {}),
      ...(deps.chat !== undefined ? { chat: deps.chat.newest() } : {}),
      ...(deps.modelRules !== undefined ? { modelRules: deps.modelRules.view() } : {}),
      ...(deps.alerts !== undefined ? { alerts: deps.alerts.view() } : {}),
      features: deps.projection.features(),
      ...(deps.pullRequests !== undefined ? { pullRequests: deps.pullRequests() } : {}),
      threads: deps.projection.threads(),
      ...(deps.projectNames !== undefined
        ? {
            projectNames: deps.projectNames.view(),
            projectAliases: deps.projectNames.aliases(),
            projectHidden: deps.projectNames.hidden(),
          }
        : {}),
      ...(deps.work !== undefined ? { work: deps.work() } : {}),
      ...(deps.plan !== undefined ? { plan: deps.plan() } : {}),
      ...(deps.officeCode !== undefined ? { officeCode: deps.officeCode.view() } : {}),
      ...(deps.localFun !== undefined ? { localFun: deps.localFun.view() } : {}),
      ...(deps.freeTime !== undefined ? { freeTime: deps.freeTime.view() } : {}),
      ...(deps.connections !== undefined ? { connections: deps.connections.view() } : {}),
      ...(deps.library !== undefined ? { library: deps.library.cards() } : {}),
      ...(deps.agentVersions !== undefined ? { agentVersions: deps.agentVersions() } : {}),
    });
    const unsubscribe = deps.bus.subscribe((message) => {
      if (message.kind === "agent_changed") send({ type: "agent", agent: message.agent });
      if (message.kind === "projects_changed") send({ type: "projects", projects: message.projects });
      if (message.kind === "budget_changed") send({ type: "budget", budget: deps.budget?.() ?? OFF });
      if (message.kind === "budget_changed" && deps.localFun !== undefined)
        send({ type: "local_fun", localFun: deps.localFun.view() });
      if (message.kind === "budget_changed" && deps.freeTime !== undefined)
        send({ type: "free_time", freeTime: deps.freeTime.view() });
      if (message.kind === "cloud_crew_changed") send({ type: "cloud_crew", cloudCrew: cloudCrewFlag(deps) });
      if (message.kind === "life_lived") send({ type: "life", life: message.life });
      if (message.kind === "chat_said") send({ type: "chat", line: message.line });
      if (message.kind === "work_changed" && deps.work !== undefined)
        send({ type: "work", work: deps.work() });
      if (message.kind === "plan_changed" && deps.plan !== undefined)
        send({ type: "plan", plan: deps.plan() });
      if (message.kind === "model_rules_changed" && deps.modelRules !== undefined) {
        send({ type: "model_rules", ...deps.modelRules.view() });
      }
      if (message.kind === "team_changed") send({ type: "team", team: deps.team });
      if (message.kind === "desks_changed")
        send({ type: "desks", desks: message.desks, built: message.built });
      if (message.kind === "threads_changed") send({ type: "threads", threads: message.threads });
      if (message.kind === "pull_requests_changed" && deps.pullRequests !== undefined)
        send({ type: "pull_requests", pullRequests: deps.pullRequests() });
      if (message.kind === "features_changed") send({ type: "features", features: message.features });
      if (message.kind === "alerts_changed") send({ type: "alerts", alerts: message.alerts });
      if (message.kind === "releases_changed" && deps.releases !== undefined)
        send({ type: "releases", releases: deps.releases.view() });
      if (message.kind === "hires_changed" && deps.hires !== undefined)
        send({ type: "hires", hires: deps.hires.view() });
      if (message.kind === "joins_changed" && deps.officeCode !== undefined)
        send({ type: "office_code", officeCode: deps.officeCode.view() });
      if (message.kind === "agent_library_changed" && deps.library !== undefined) {
        send({ type: "library", library: deps.library.cards() });
        // A pop-up open in this window reads the new words too, so it never shows a version that is gone.
        if (openedAgent !== undefined)
          send({ type: "library_agent", slug: openedAgent, agent: deps.library.detail(openedAgent) ?? null });
      }
      if (message.kind === "agent_library_changed" && deps.agentVersions !== undefined)
        send({ type: "agent_versions", agentVersions: deps.agentVersions() });
      if (message.kind === "connections_changed" && deps.connections !== undefined)
        send({ type: "connections", connections: deps.connections.view() });
      if (message.kind === "project_names_changed") send({ type: "project_names", names: message.names });
      if (message.kind === "project_aliases_changed")
        send({ type: "project_aliases", aliases: message.aliases });
      if (message.kind === "project_hidden_changed") send({ type: "project_hidden", hidden: message.hidden });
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

    // After the key, a window may send only an answer, a model action, your alert switches, a feature approval or name, or a walk; anything else (such as an old page asking for
    // model-written lines) is ignored. Only the office itself asks the fun desk (office-life).
    let lastWalk = -Infinity;
    socket.on("message", (data) => {
      const text = asText(data);
      const answer = questions === undefined ? undefined : parseAnswer(text);
      if (answer !== undefined && questions !== undefined) {
        const asked = questions.questions().find((q) => q.id === answer.id);
        if (asked !== undefined && questions.answer(answer.id, answer.behavior)) {
          // "Allow <model> for this thread" on a model question: this thread may use that model until it ends.
          if (answer.allowFor === "thread" && asked.tool === MODEL_TOOL) {
            deps.modelRules?.approveAsked(
              { agentId: asked.agentId, sessionId: asked.sessionId },
              asked.preview,
              "thread",
            );
          }
          deps.onAnswer?.({ answered: answer.behavior, agentId: asked.agentId });
        }
        return;
      }
      const releasePress = deps.releases === undefined ? undefined : parseReleasePress(parseJson(text) ?? {});
      if (releasePress !== undefined && deps.releases !== undefined) {
        // Only this window message counts as the owner's press; a failure leaves the card as it was.
        void deps.releases.press(releasePress).catch(() => undefined);
        return;
      }
      const hireAction = deps.hires === undefined ? undefined : parseHireActionMessage(text);
      if (hireAction !== undefined && deps.hires !== undefined) {
        const outcome = applyHireAction(deps.hires, hireAction.agentId, hireAction.action);
        send({ type: "hire_action_result", agentId: hireAction.agentId, outcome });
        return;
      }
      const modelAction = deps.modelRules === undefined ? undefined : parseModelAction(text);
      if (modelAction !== undefined && deps.modelRules !== undefined) {
        // Both refuse quietly when there is nothing to approve or remove; the window gets the new view on change.
        if (modelAction.action === "approve")
          deps.modelRules.approveNote(modelAction.agentId, modelAction.model, modelAction.scope);
        else deps.modelRules.remove(modelAction.scope, modelAction.key, modelAction.model);
        return;
      }
      if (deps.freeTime !== undefined && handleFreeTime(deps.freeTime, text)) return;
      const alerts = deps.alerts === undefined ? undefined : parseAlertsMessage(text);
      if (alerts !== undefined) {
        // Saved and told to every window (this one too) through the bus.
        deps.alerts?.set(alerts);
        return;
      }
      const approval = deps.features === undefined ? undefined : parseFeatureApproval(text);
      if (approval !== undefined) {
        deps.features?.approve(approval.project, approval.feature, approval.stage);
        return;
      }
      const naming = deps.features === undefined ? undefined : parseFeatureName(text);
      if (naming !== undefined) {
        // The thread the card is about, found by the office: a window never names a session id.
        const sessionId = deps.projection.sessionOf(naming.agentId);
        if (sessionId !== undefined) deps.features?.name(sessionId, naming.feature);
        return;
      }
      const roleChoice = deps.features === undefined ? undefined : parseRoleChoice(text);
      if (roleChoice !== undefined) {
        deps.features?.chooseRole(roleChoice.sessionId, roleChoice.role);
        return;
      }
      const environment = deps.connections === undefined ? undefined : parseEnvironmentAdd(text);
      if (environment !== undefined) {
        deps.connections?.addEnvironment(environment);
        return;
      }
      const open = deps.library === undefined ? undefined : parseLibraryOpen(text);
      if (open !== undefined) {
        // The words of one agent go to the window that opened it only.
        const agent = deps.library?.detail(open);
        openedAgent = open;
        send(
          agent === undefined
            ? { type: "library_agent", slug: open, agent: null }
            : { type: "library_agent", slug: open, agent },
        );
        return;
      }
      const addressAsk = deps.libraryAddress === undefined ? undefined : parseAddressAsk(text);
      if (addressAsk !== undefined && deps.libraryAddress !== undefined) {
        // Only the asking window hears the address, and it never travels in the broadcast snapshot.
        const ask = addressAsk === "replace" ? deps.libraryAddress.replace : deps.libraryAddress.read;
        void ask().then(
          (view) => {
            send({ type: "library_address", ...view });
          },
          () => {
            send({ type: "library_address", state: "unavailable" });
          },
        );
        return;
      }
      const history = deps.library === undefined ? undefined : parseLibraryHistory(text);
      if (history !== undefined) {
        // The kept versions go to the window that asked, with the words Compare needs.
        send({ type: "library_history", slug: history, versions: deps.library?.historyView(history) ?? [] });
        return;
      }
      const request = deps.library === undefined ? undefined : parseLibraryRequest(text);
      if (request !== undefined && deps.library !== undefined) {
        const library = deps.library;
        const result =
          request.action === "save"
            ? library.save(request.slug, request.draft)
            : request.action === "create"
              ? library.createNamed(request.draft)
              : request.action === "restore"
                ? library.restore(request.slug, request.version, request.shipped)
                : library.useDefault(request.slug);
        // The answer goes to this window only, in fixed words that never repeat the text it sent.
        const slug =
          request.action === "create" ? (("slug" in result ? result.slug : undefined) ?? "") : request.slug;
        send(
          result.ok
            ? {
                type: "library_result",
                action: request.action,
                slug,
                ok: true,
                version: result.version,
                changed: result.changed,
              }
            : { type: "library_result", action: request.action, slug, ok: false, errors: result.errors },
        );
        return;
      }
      const rename = deps.projectNames === undefined ? undefined : parseRenameMessage(text);
      if (rename !== undefined) {
        const result = deps.projectNames?.rename(rename.project, rename.name);
        // A refused name is told to this window only, so it can say why; everyone else keeps what they have.
        if (result !== undefined && !result.ok)
          send({ type: "rename_refused", project: rename.project, reason: result.reason });
        return;
      }
      const showUnder = deps.projectNames === undefined ? undefined : parseShowUnderMessage(text);
      if (showUnder !== undefined) {
        const result = deps.projectNames?.showUnder(showUnder.project, showUnder.target);
        // A refused choice is told to this window only, so it can say why; everyone else keeps what they have.
        if (result !== undefined && !result.ok)
          send({ type: "show_under_refused", project: showUnder.project, reason: result.reason });
        return;
      }
      const hideProject = deps.projectNames === undefined ? undefined : parseHideProjectMessage(text);
      if (hideProject !== undefined) {
        deps.projectNames?.setHidden(hideProject.project, hideProject.hidden);
        return;
      }
      const officeCode = deps.officeCode;
      if (officeCode !== undefined) {
        const joinAnswer = parseJoinAnswer(text);
        if (joinAnswer !== undefined) {
          void officeCode.answer(joinAnswer.id, joinAnswer.answer);
          return;
        }
        const approvalOn = parseJoinApproval(text);
        if (approvalOn !== undefined) {
          officeCode.setApproval(approvalOn);
          return;
        }
        const make = parseCodeMake(text);
        if (make !== undefined) {
          // The answer goes to this window only, in plain words; the code is never in it.
          void officeCode.make(make).then((result) => {
            send({ type: "code_result", what: make, ...result });
          });
          return;
        }
        if (parseJson(text)?.type === "code_reveal") {
          // The code leaves the office only here, to the window that pressed Show or Copy.
          const code = officeCode.reveal();
          send(code === undefined ? { type: "code", code: null } : { type: "code", code });
          return;
        }
      }
      const localFun = deps.localFun;
      if (localFun !== undefined) {
        const change = parseLocalFunChange(text);
        if (change !== undefined) {
          // A switch that could not be saved must never stop the office: say so in plain words to this window.
          localFun.change(change).catch(() => {
            send({ type: "local_fun_failed" });
          });
          return;
        }
        if (parseJson(text)?.type === "local_fun_check") {
          localFun.check().catch(() => {
            send({ type: "local_fun_failed" });
          });
          return;
        }
      }
      const walk = deps.life === undefined ? undefined : parseWalk(text);
      if (walk !== undefined && Date.now() - lastWalk >= WALK_EVERY_MS) {
        lastWalk = Date.now();
        deps.life?.walk(walk);
      }
    });
  });
}
