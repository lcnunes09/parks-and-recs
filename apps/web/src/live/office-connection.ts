import {
  type LibraryCard,
  AGENT_SLUG,
  type LibraryDetail,
  type LibraryAddressView,
  type LibraryHistoryEntry,
  type LibraryDraft,
  type LibraryResult,
  isChatLine,
  isDeviceName,
  isLifeView,
  parseAlerts,
  type ChatLine,
  type FeatureView,
  isUnreadReason,
  type PullRequestReading,
  type PullRequestProblem,
  type PullRequestHealth,
  type PullRequestRecord,
  type RepoReading,
  type ChatRow,
  type LoneRow,
  type ThreadBoard,
  type WaitingThread,
  type Connections,
  type HeardProject,
  type HireAction,
  type LifeView,
  type NeedsYouAlerts,
  type ProjectAliases,
  type ProjectNames,
  type SeatedMember,
  type WalkTo,
} from "@parks-and-recs/core";
import {
  parseLibraryCards,
  parseLibraryDetail,
  parseLibraryAddress,
  parseLibraryHistory,
  parseLibraryResult,
} from "../office-model/library-view.ts";
import type { AgentVersions } from "../store/agent-versions.ts";
import { parseConnections } from "../office-model/connections-view.ts";
import {
  isBudget,
  isModelRules,
  isQuestion,
  isPlanView,
  isWorkView,
  type AgentView,
  type Behavior,
  type Budget,
  type ModelRules,
  type Question,
  type PlanView,
  type WorkView,
  parseCodeResult,
  parseFreeTimeView,
  parseHireActionResult,
  parseHiresView,
  parseLocalFunView,
  parseOfficeCodeView,
  parseReleasesView,
  type FreeTimeView,
  type HireActionResult,
  type HiresView,
  type LocalFunChange,
  type LocalFunView,
  type ReleasesView,
  type CodeResult,
  type OfficeCodeView,
  type ModelActionRequest,
} from "../office-model/index.ts";

/** WebSocket close code the office uses when the key is wrong (see the server's live window). */
export const KEY_REFUSED = 1008;
const FIRST_RETRY_MS = 500;
const MAX_RETRY_MS = 10_000;

/** Where you asked to walk: a point on the floor, or one of your places. The office checks both. */
export type { WalkTo } from "@parks-and-recs/core";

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
      /** What the office can read of pull requests, read-only. Left out by an older office. */
      readonly pullRequests?: PullRequestReading;
      /** The office's own token budget (numbers only). Left out by an older office. */
      readonly budget?: Budget;
      /** Whether this office is set up to hear the Cloud crew; never the relay's address or keys. */
      readonly cloudCrew?: CloudCrewFlag;
      /** The office's life as of the last second. Left out by an older office. */
      readonly life?: LifeView;
      /** Today's chat, kept by the office (the newest lines). Left out by an older office. */
      readonly chat?: readonly ChatLine[];
      /** The model rule: your standing approvals and open alerts. Left out by an older office. */
      readonly modelRules?: ModelRules;
      /** Your "Needs you alerts" switches, kept by the office. Left out by an older office (all on). */
      readonly alerts?: NeedsYouAlerts;
      /** Work tokens per agent, numbers only (show-work-tokens). Left out by an older office. */
      readonly work?: WorkView;
      /** The plan meter: whether its status line is on, and the last reading (show-work-tokens). */
      readonly plan?: PlanView;
      /** Every feature the office has seen, with its stage and what it waits for (work-pipeline). */
      readonly features?: readonly FeatureView[];
      /** Threads in line for a teammate, and those with no feature or no role (seat-threads-by-role). */
      readonly threads?: ThreadBoard;
      /** Projects heard of in the last 30 days, newest first (tidy-office-panels). Left out by an older office. */
      readonly projects?: readonly HeardProject[];
      /** The names you gave projects, by the office's name for each (tidy-office-panels). Left out by an older office. */
      readonly projectNames?: ProjectNames;
      /** Which project each project is shown under ("Show under"). Left out by an older office. */
      readonly projectAliases?: ProjectAliases;
      /** Projects hidden from the main Projects grid (projects-page-redesign-and-hide). */
      readonly projectHidden?: readonly string[];
      /** The Office code card and the requests to join (join-with-office-code). Never the code itself. */
      readonly officeCode?: OfficeCodeView;
      /** Local fun: the owner's switches and the chip (local-fun-writer). Left out by an older office. */
      readonly localFun?: LocalFunView;
      /** The Free-time log (local-free-time-choices). Left out by an older office. */
      readonly freeTime?: FreeTimeView;
      /** Rosa's releases: cards waiting for you, held notes and done (rosa-releases-any-project). */
      readonly releases?: ReleasesView;
      /** Hired teammates and waiting introductions (hire-cards-and-local-introduction). */
      readonly hires?: HiresView;
      /** What is and is not connected (connect-every-project). Left out by an older office. */
      readonly connections?: Connections;
      /** The agent library's cards for the Details page (shared-agent-library). Left out by an older office. */
      readonly library?: readonly LibraryCard[];
      /** Each library agent's current version by lower-case name (shared-agent-library). Left out by an older office. */
      readonly agentVersions?: AgentVersions;
    }
  /** The card or the requests changed (a request came, was answered, a switch moved, the code changed). */
  | { readonly type: "office_code"; readonly officeCode: OfficeCodeView }
  /** Local fun changed: a switch moved, the chip changed, a line was written. */
  | { readonly type: "local_fun"; readonly localFun: LocalFunView }
  | { readonly type: "free_time"; readonly freeTime: FreeTimeView }
  /** A Local fun switch could not be saved on this computer. Nothing changed. */
  | { readonly type: "local_fun_failed" }
  /** A release card opened, changed or closed. */
  | { readonly type: "releases"; readonly releases: ReleasesView }
  /** The waiting introductions or hired teammates changed. */
  | { readonly type: "hires"; readonly hires: HiresView }
  /** The office's reply to an owner hire_action sent from this window. */
  | { readonly type: "hire_action_result"; readonly result: HireActionResult }
  /** The library changed: its cards again. */
  | { readonly type: "library"; readonly library: readonly LibraryCard[] }
  /** The shared library address (or why there is none), for the strip on Details. */
  | { readonly type: "library_address"; readonly view: LibraryAddressView }
  /** The kept versions of one agent, for History. */
  | {
      readonly type: "library_history";
      readonly slug: string;
      readonly versions: readonly LibraryHistoryEntry[];
    }
  /** The answer to a save, a create or "Use the default", for the window that asked. */
  | { readonly type: "library_result"; readonly result: LibraryResult }
  /** The answer to opening one agent: its words, or null when the office has no such agent. */
  | { readonly type: "library_agent"; readonly slug: string; readonly agent: LibraryDetail | null }
  /** The library's versions changed, so rows can say a newer one exists. */
  | { readonly type: "agent_versions"; readonly agentVersions: AgentVersions }
  /** A source connected, went quiet or was put on your list (connect-every-project). */
  | { readonly type: "connections"; readonly connections: Connections }
  /** What came of "Make a new code" or "Change the keys". */
  | ({ readonly type: "code_result" } & CodeResult)
  /** The code, in answer to your Show or Copy. Handled inside the connection; never reaches the store. */
  | { readonly type: "code"; readonly code: string | null }
  /** The list of projects changed: a new project, a newer last note, or one aged out. */
  | { readonly type: "projects"; readonly projects: readonly HeardProject[] }
  /** You renamed a project (in this or another window), or went back to its own name. */
  | { readonly type: "project_names"; readonly names: ProjectNames }
  /** You showed a project under another, or undid it (in this or another window). */
  | { readonly type: "project_aliases"; readonly aliases: ProjectAliases }
  /** You hid or restored a project on the Projects tab (in this or another window). */
  | { readonly type: "project_hidden"; readonly hidden: readonly string[] }
  /** The office kept things as they were: the project is unknown, or the choice would make a chain or a loop. */
  | {
      readonly type: "show_under_refused";
      readonly project: string;
      readonly reason: "invalid" | "unknown-project";
    }
  /** The office kept the old name for a project: yours was invalid or another project already has it. */
  | {
      readonly type: "rename_refused";
      readonly project: string;
      readonly reason: "invalid" | "taken" | "unknown-project";
    }
  /** The team list changed: a hire, a let-go, a rename (new-agents-join-office). */
  | { readonly type: "team"; readonly team: readonly SeatedMember[] }
  /** The board of features changed (work-pipeline). */
  | { readonly type: "features"; readonly features: readonly FeatureView[] }
  /** What the office can read of pull requests changed (read-pr-state-for-phases). */
  | { readonly type: "pull_requests"; readonly pullRequests: PullRequestReading }
  /** The threads in line, or with no role, changed (seat-threads-by-role). */
  | { readonly type: "threads"; readonly threads: ThreadBoard }
  /** You (in this or another window) changed a "Needs you alerts" switch. */
  | { readonly type: "alerts"; readonly alerts: NeedsYouAlerts }
  | { readonly type: "model_rules"; readonly modelRules: ModelRules }
  | { readonly type: "agent"; readonly agent: AgentView }
  | { readonly type: "questions"; readonly questions: readonly Question[] }
  | { readonly type: "budget"; readonly budget: Budget }
  /** New work-token figures (show-work-tokens). */
  | { readonly type: "work"; readonly work: WorkView }
  /** A new plan meter reading (show-work-tokens). */
  | { readonly type: "plan"; readonly plan: PlanView }
  /** The relay started or stopped refusing the office's read key. */
  | { readonly type: "cloud_crew"; readonly cloudCrew: CloudCrewFlag }
  /** One more second of the office's life. */
  | { readonly type: "life"; readonly life: LifeView }
  /** A new line in the office's chat. */
  | { readonly type: "chat"; readonly line: ChatLine };

/** Whether the office listens for the Cloud crew. Only yes or no reaches the page. */
export interface CloudCrewFlag {
  readonly on: boolean;
  /** True only while the relay refuses the office's read key. */
  readonly refused?: boolean;
}

/** Only booleans get through: the page never learns anything else about the relay. */
/** A team member the page can seat: it has an id and a desk number. */
const isSeatedMember = (m: unknown): m is SeatedMember =>
  isObject(m) && typeof m.agentId === "string" && typeof m.seat === "number";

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
const PULL_REQUEST_STATES: readonly unknown[] = ["draft", "open", "merged", "closed"];
/** One pull request, rebuilt from only the five facts the office keeps, so nothing else a message carries is held. */
function pullRequestRecordOf(value: unknown): PullRequestRecord | undefined {
  if (!isObject(value)) return undefined;
  const { repo, number, branch, state, at } = value;
  if (typeof repo !== "string" || typeof number !== "number" || typeof branch !== "string") return undefined;
  if (!PULL_REQUEST_STATES.includes(state)) return undefined;
  const health = pullRequestHealthOf(value.health);
  const unread = isUnreadReason(value.unread) ? value.unread : undefined;
  return {
    repo,
    number,
    branch,
    state: state as PullRequestRecord["state"],
    ...(typeof at === "number" ? { at } : {}),
    ...(health !== undefined ? { health } : {}),
    ...(unread !== undefined ? { unread } : {}),
  };
}
const MERGES: readonly unknown[] = ["clean", "conflicts", "unknown"];
const CHECKS: readonly unknown[] = ["passing", "failing", "running", "unreadable"];
/** The two words a pull request's health is made of; anything else is dropped (show-pull-request-health). */
function pullRequestHealthOf(value: unknown): PullRequestHealth | undefined {
  if (!isObject(value) || !MERGES.includes(value.merge) || !CHECKS.includes(value.checks)) return undefined;
  return {
    merge: value.merge as PullRequestHealth["merge"],
    checks: value.checks as PullRequestHealth["checks"],
    ...(typeof value.readAt === "number" ? { readAt: value.readAt } : {}),
  };
}
function pullRequestReadingOf(value: unknown): PullRequestReading | undefined {
  if (!isObject(value) || !Array.isArray(value.records)) return undefined;
  const status = value.status;
  if (status !== "connected" && status !== "not_connected" && status !== "old") return undefined;
  const records = value.records.flatMap((r: unknown) => {
    const record = pullRequestRecordOf(r);
    return record === undefined ? [] : [record];
  });
  const repos = Array.isArray(value.repos)
    ? value.repos.flatMap((r: unknown) => {
        const reading = repoReadingOf(r);
        return reading === undefined ? [] : [reading];
      })
    : undefined;
  const found = Array.isArray(value.found)
    ? value.found.filter((f: unknown): f is string => typeof f === "string")
    : undefined;
  const unreadable = Array.isArray(value.checksUnreadable)
    ? value.checksUnreadable.filter((f: unknown): f is string => typeof f === "string")
    : undefined;
  return {
    status,
    records,
    ...(repos !== undefined ? { repos } : {}),
    ...(typeof value.hasToken === "boolean" ? { hasToken: value.hasToken } : {}),
    ...(found !== undefined ? { found } : {}),
    ...(typeof value.checkedAt === "number" ? { checkedAt: value.checkedAt } : {}),
    ...(unreadable !== undefined && unreadable.length > 0 ? { checksUnreadable: unreadable } : {}),
    ...(PROBLEMS.includes(value.problem) ? { problem: value.problem as PullRequestProblem } : {}),
  };
}
const REPO_SOURCES: readonly unknown[] = ["clone", "added", "roster", "notes"];
const REPO_STATES: readonly unknown[] = ["not-yet", "read", "refused", "unreachable"];
const PROBLEMS: readonly unknown[] = ["no-token", "no-repos", "refused", "unreachable"];
/** One repository's reading, rebuilt from only its name, where it came from and how reading it went. */
function repoReadingOf(value: unknown): RepoReading | undefined {
  if (!isObject(value)) return undefined;
  const { repo, source, state } = value;
  if (typeof repo !== "string" || !REPO_SOURCES.includes(source) || !REPO_STATES.includes(state))
    return undefined;
  return { repo, source: source as RepoReading["source"], state: state as RepoReading["state"] };
}
const isFeatureView = (value: unknown): value is FeatureView =>
  isObject(value) &&
  typeof value.project === "string" &&
  typeof value.name === "string" &&
  Array.isArray(value.steps) &&
  Array.isArray(value.working);
const isLoneRow = (value: unknown): value is LoneRow =>
  isObject(value) &&
  typeof value.sessionId === "string" &&
  typeof value.project === "string" &&
  typeof value.teammate === "string";
const isWaitingThread = (value: unknown): value is WaitingThread =>
  isObject(value) &&
  typeof value.sessionId === "string" &&
  typeof value.project === "string" &&
  typeof value.skill === "string" &&
  typeof value.since === "number";
const isChatRow = (value: unknown): value is ChatRow =>
  isObject(value) &&
  typeof value.sessionId === "string" &&
  typeof value.project === "string" &&
  typeof value.since === "number";
/** A thread board, with anything that is not a thread dropped; undefined when it is not a board at all. */
const threadBoardOf = (value: unknown): ThreadBoard | undefined =>
  isObject(value) && Array.isArray(value.lone) && Array.isArray(value.waiting)
    ? {
        lone: value.lone.filter(isLoneRow),
        waiting: value.waiting.filter(isWaitingThread),
        ...(Array.isArray(value.chats) ? { chats: value.chats.filter(isChatRow) } : {}),
      }
    : undefined;
const isHeardProject = (value: unknown): value is HeardProject =>
  isObject(value) &&
  typeof value.name === "string" &&
  value.name.length > 0 &&
  value.name.length <= 100 &&
  typeof value.lastNoteAt === "number" &&
  Number.isFinite(value.lastNoteAt);
/** Library versions by lower-case agent name: only a short name with a whole version from 1, so nothing odd is kept. */
const agentVersionsOf = (value: unknown): AgentVersions | undefined => {
  if (!isObject(value)) return undefined;
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] =>
        entry[0].length > 0 &&
        entry[0].length <= 40 &&
        entry[0] === entry[0].toLowerCase() &&
        typeof entry[1] === "number" &&
        Number.isInteger(entry[1]) &&
        entry[1] >= 1 &&
        entry[1] <= 1_000_000,
    ),
  );
};
/** "Show under" choices: only plain short text, so nothing odd gets kept. */
const projectAliasesOf = (value: unknown): ProjectAliases | undefined => {
  if (!isObject(value)) return undefined;
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === "string" &&
        entry[1].length > 0 &&
        entry[1].length <= 200 &&
        entry[0].length <= 200,
    ),
  );
};
/** Names you gave projects: only plain short text, so nothing odd gets kept. */
const projectNamesOf = (value: unknown): ProjectNames | undefined => {
  if (!isObject(value)) return undefined;
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === "string" &&
        entry[1].length > 0 &&
        entry[1].length <= 40 &&
        entry[0].length <= 200,
    ),
  );
};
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
    const alerts = parseAlerts(message.alerts);
    const projectNames = projectNamesOf(message.projectNames);
    const projectAliases = projectAliasesOf(message.projectAliases);
    const projectHidden = Array.isArray(message.projectHidden)
      ? message.projectHidden.filter((item): item is string => typeof item === "string")
      : undefined;
    const threads = threadBoardOf(message.threads);
    const pullRequests = pullRequestReadingOf(message.pullRequests);
    const officeCode = parseOfficeCodeView(message.officeCode);
    const localFun = parseLocalFunView(message.localFun);
    const freeTime = parseFreeTimeView(message.freeTime);
    const releases = parseReleasesView(message.releases);
    const hires = parseHiresView(message.hires);
    const connections = parseConnections(message.connections);
    const library = parseLibraryCards(message.library);
    const agentVersions = agentVersionsOf(message.agentVersions);
    return {
      type: "snapshot",
      ...(isVersion(message.version) ? { version: message.version } : {}),
      ...(typeof message.device === "string" && isDeviceName(message.device)
        ? { device: message.device }
        : {}),
      agents: message.agents.filter(isAgent),
      team: (message.team as unknown[]).filter(isSeatedMember),
      ...(Array.isArray(message.questions) ? { questions: message.questions.filter(isQuestion) } : {}),
      ...(isBudget(message.budget) ? { budget: message.budget } : {}),
      ...(cloudCrew !== undefined ? { cloudCrew } : {}),
      ...(isLifeView(message.life) ? { life: message.life } : {}),
      ...(Array.isArray(message.chat) ? { chat: message.chat.filter(isChatLine) } : {}),
      ...(isModelRules(message.modelRules) ? { modelRules: message.modelRules } : {}),
      ...(alerts !== undefined ? { alerts } : {}),
      ...(isWorkView(message.work) ? { work: message.work } : {}),
      ...(isPlanView(message.plan) ? { plan: message.plan } : {}),
      ...(Array.isArray(message.features) ? { features: message.features.filter(isFeatureView) } : {}),
      ...(pullRequests !== undefined ? { pullRequests } : {}),
      ...(threads !== undefined ? { threads } : {}),
      ...(Array.isArray(message.projects) ? { projects: message.projects.filter(isHeardProject) } : {}),
      ...(projectNames !== undefined ? { projectNames } : {}),
      ...(projectAliases !== undefined ? { projectAliases } : {}),
      ...(projectHidden !== undefined ? { projectHidden } : {}),
      ...(officeCode !== undefined ? { officeCode } : {}),
      ...(localFun !== undefined ? { localFun } : {}),
      ...(freeTime !== undefined ? { freeTime } : {}),
      ...(releases !== undefined ? { releases } : {}),
      ...(hires !== undefined ? { hires } : {}),
      ...(connections !== undefined ? { connections } : {}),
      ...(library !== undefined ? { library } : {}),
      ...(agentVersions !== undefined ? { agentVersions } : {}),
    };
  }
  if (message.type === "library") {
    const library = parseLibraryCards(message.library);
    return library === undefined ? undefined : { type: "library", library };
  }
  if (
    message.type === "library_history" &&
    typeof message.slug === "string" &&
    AGENT_SLUG.test(message.slug)
  ) {
    const versions = parseLibraryHistory(message.versions);
    return versions === undefined ? undefined : { type: "library_history", slug: message.slug, versions };
  }
  if (message.type === "library_address") {
    const view = parseLibraryAddress(message);
    return view === undefined ? undefined : { type: "library_address", view };
  }
  if (message.type === "library_result") {
    const result = parseLibraryResult(message);
    return result === undefined ? undefined : { type: "library_result", result };
  }
  if (message.type === "library_agent" && typeof message.slug === "string") {
    if (message.agent === null) return { type: "library_agent", slug: message.slug, agent: null };
    const agent = parseLibraryDetail(message.agent);
    return agent === undefined ? undefined : { type: "library_agent", slug: message.slug, agent };
  }
  if (message.type === "agent_versions") {
    const agentVersions = agentVersionsOf(message.agentVersions);
    return agentVersions === undefined ? undefined : { type: "agent_versions", agentVersions };
  }
  if (message.type === "connections") {
    const connections = parseConnections(message.connections);
    return connections === undefined ? undefined : { type: "connections", connections };
  }
  if (message.type === "releases") {
    const releases = parseReleasesView(message.releases);
    return releases === undefined ? undefined : { type: "releases", releases };
  }
  if (message.type === "hires") {
    const hires = parseHiresView(message.hires);
    return hires === undefined ? undefined : { type: "hires", hires };
  }
  if (message.type === "hire_action_result") {
    const result = parseHireActionResult(message);
    return result === undefined ? undefined : { type: "hire_action_result", result };
  }
  if (message.type === "office_code") {
    const officeCode = parseOfficeCodeView(message.officeCode);
    return officeCode === undefined ? undefined : { type: "office_code", officeCode };
  }
  if (message.type === "local_fun_failed") return { type: "local_fun_failed" };
  if (message.type === "free_time") {
    const freeTime = parseFreeTimeView(message.freeTime);
    return freeTime === undefined ? undefined : { type: "free_time", freeTime };
  }
  if (message.type === "local_fun") {
    const localFun = parseLocalFunView(message.localFun);
    return localFun === undefined ? undefined : { type: "local_fun", localFun };
  }
  if (message.type === "code_result") {
    const result = parseCodeResult(message);
    return result === undefined ? undefined : { type: "code_result", ...result };
  }
  if (message.type === "code") {
    return typeof message.code === "string" && message.code.length <= 2000
      ? { type: "code", code: message.code }
      : message.code === null
        ? { type: "code", code: null }
        : undefined;
  }
  if (message.type === "team" && Array.isArray(message.team))
    return { type: "team", team: message.team.filter(isSeatedMember) };
  if (message.type === "features" && Array.isArray(message.features))
    return { type: "features", features: message.features.filter(isFeatureView) };
  if (message.type === "pull_requests") {
    const pullRequests = pullRequestReadingOf(message.pullRequests);
    return pullRequests === undefined ? undefined : { type: "pull_requests", pullRequests };
  }
  if (message.type === "threads") {
    const threads = threadBoardOf(message.threads);
    return threads === undefined ? undefined : { type: "threads", threads };
  }
  if (message.type === "projects" && Array.isArray(message.projects)) {
    return { type: "projects", projects: message.projects.filter(isHeardProject) };
  }
  if (message.type === "project_names") {
    const names = projectNamesOf(message.names);
    return names === undefined ? undefined : { type: "project_names", names };
  }
  if (message.type === "project_aliases") {
    const aliases = projectAliasesOf(message.aliases);
    return aliases === undefined ? undefined : { type: "project_aliases", aliases };
  }
  if (message.type === "project_hidden") {
    return Array.isArray(message.hidden) && message.hidden.every((item) => typeof item === "string")
      ? { type: "project_hidden", hidden: [...message.hidden] }
      : undefined;
  }
  if (
    message.type === "show_under_refused" &&
    typeof message.project === "string" &&
    (message.reason === "invalid" || message.reason === "unknown-project")
  ) {
    return { type: "show_under_refused", project: message.project, reason: message.reason };
  }
  if (
    message.type === "rename_refused" &&
    typeof message.project === "string" &&
    (message.reason === "invalid" || message.reason === "taken" || message.reason === "unknown-project")
  ) {
    return { type: "rename_refused", project: message.project, reason: message.reason };
  }
  if (message.type === "alerts") {
    const changed = parseAlerts(message.alerts);
    return changed === undefined ? undefined : { type: "alerts", alerts: changed };
  }
  if (message.type === "model_rules") {
    const modelRules = { approvals: message.approvals, alerts: message.alerts, sessions: message.sessions };
    return isModelRules(modelRules) ? { type: "model_rules", modelRules } : undefined;
  }
  if (message.type === "cloud_crew") {
    const cloudCrew = cloudCrewFlagOf(message.cloudCrew);
    return cloudCrew === undefined ? undefined : { type: "cloud_crew", cloudCrew };
  }
  if (message.type === "budget" && isBudget(message.budget))
    return { type: "budget", budget: message.budget };
  if (message.type === "work" && isWorkView(message.work)) return { type: "work", work: message.work };
  if (message.type === "plan" && isPlanView(message.plan)) return { type: "plan", plan: message.plan };
  if (message.type === "life" && isLifeView(message.life)) return { type: "life", life: message.life };
  if (message.type === "chat" && isChatLine(message.line)) return { type: "chat", line: message.line };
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
  private readonly codeAsks: ((code: string | null) => void)[] = [];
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
        if (event.type === "code") {
          // The secret goes only to whoever pressed Show or Copy, and is never passed on to the store.
          this.codeAsks.shift()?.(event.code);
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
  answer(id: string, behavior: Behavior, allowFor?: "thread"): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(
      JSON.stringify({ type: "answer", id, behavior, ...(allowFor === undefined ? {} : { allowFor }) }),
    );
    return true;
  }

  /**
   * An "Allow ..." button on a model note, or Remove on a standing approval (spec: model-rules). The office only
   * accepts an approve for a note that is really open, and finds the thread or project itself. Returns whether it
   * was sent.
   */
  modelAction(request: ModelActionRequest): boolean {
    if (!this.live || this.socket === undefined) return false;
    const message =
      request.action === "approve"
        ? { type: "model_approve", agentId: request.agentId, model: request.model, scope: request.scope }
        : { type: "model_remove", scope: request.scope, key: request.key, model: request.model };
    this.socket.send(JSON.stringify(message));
    return true;
  }

  /**
   * Sends your click on the floor, or the place you picked, to the office, which moves you in everyone's office.
   * Only on a live connection; returns whether it was sent. Life, and any talk, only ever comes back from the office.
   */
  walk(to: WalkTo): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "walk", ...to }));
    return true;
  }

  /**
   * Sends your four "Needs you alerts" switches to the office, which keeps them and tells every window (this one
   * too). Only on a live connection; returns whether it was sent.
   */
  setAlerts(alerts: NeedsYouAlerts): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "alerts", alerts }));
    return true;
  }

  /** Sends your tap on "Approve the proposal" (or the build, or the review) for a feature. Only on a live connection. */
  approveFeature(project: string, feature: string, stage: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "feature_approve", project, feature, stage }));
    return true;
  }

  /** Saves an edit of one agent. The office answers this window with a `library_result`. */
  saveLibraryAgent(slug: string, draft: LibraryDraft): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "library_save", slug, draft }));
    return true;
  }

  /** Makes a new agent from the name in the draft. */
  createLibraryAgent(draft: LibraryDraft): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "library_create", draft }));
    return true;
  }

  /** "Use the default": the shipped words become the next version. */
  resetLibraryAgent(slug: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "library_default", slug }));
    return true;
  }

  /** Asks for the kept versions of one agent, for History. */
  requestLibraryHistory(slug: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "library_history", slug }));
    return true;
  }

  /** Asks for the shared library address; the answer is a library_address message. */
  requestLibraryAddress(replace = false): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: replace ? "library_address_replace" : "library_address" }));
    return true;
  }

  /** Restores a kept version: the next version is made with its words. */
  restoreLibraryVersion(slug: string, version: number, shipped = false): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(
      JSON.stringify({ type: "library_restore", slug, version, ...(shipped ? { shipped } : {}) }),
    );
    return true;
  }

  /** Asks for one library agent's words, for its pop-up. Only on a live connection. */
  openLibraryAgent(slug: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "library_open", slug }));
    return true;
  }

  /** Sends the role you chose for a thread that named none (a key from the closed list). Only on a live connection. */
  chooseRole(sessionId: string, role: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "role_choose", sessionId, role }));
    return true;
  }

  /** Puts a cloud environment on your list, so the office can tell you if it goes quiet. Only on a live connection. */
  addEnvironment(name: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "environment_add", name }));
    return true;
  }

  /** Names the feature of the thread a teammate's card is about; an empty name takes it away. */
  nameFeature(agentId: string, feature: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "feature_name", agentId, feature }));
    return true;
  }

  /**
   * Sends your name for a project (empty to go back to the office's name) to the office, which keeps it and tells
   * every window. Only on a live connection; returns whether it was sent.
   */
  renameProject(project: string, name: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "rename_project", project, name }));
    return true;
  }

  /**
   * Shows a project under another project's name (an empty target undoes it). The office keeps it and tells every
   * window. Only on a live connection; returns whether it was sent.
   */
  showProjectUnder(project: string, target: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "show_project_under", project, target }));
    return true;
  }

  /**
   * Your press on a Release card: Release, Not now, Check again, or an edit of the version or notes. Only on a live
   * connection. The office treats this window message as the owner's own press, and nothing else counts.
   */
  pressRelease(
    press:
      | {
          readonly action:
            | "release"
            | "not-now"
            | "check-again"
            | "check-install"
            | "open-anyway"
            | "dismiss"
            | "close-settled"
            | "connect-not-now";
          readonly id: string;
        }
      | { readonly action: "edit"; readonly id: string; readonly version?: string; readonly notes?: string },
  ): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "release", ...press }));
    return true;
  }

  /** Your Approve or Refuse on a computer that asked to join. Only on a live connection. */
  answerJoin(id: string, answer: "approve" | "refuse"): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "join_answer", id, answer }));
    return true;
  }

  /** The "Ask me before a computer joins" switch. Only on a live connection. */
  setJoinApproval(on: boolean): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "join_approval", on }));
    return true;
  }

  /** Moves one of the Local fun switches (on, mode, free-time choices). Only on a live connection. */
  changeLocalFun(change: LocalFunChange): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "local_fun_change", change }));
    return true;
  }

  /** Your answer to a request from a free agent. It only records the answer in the office; nothing is done. */
  answerRequest(id: string, action: "accept" | "decline" | "snooze"): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "request_action", id, action }));
    return true;
  }

  /** Your confirmed "Clear diary" for one agent (the page asked you once, inside the card). */
  clearDiary(agent: string): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "diary_clear", agent }));
    return true;
  }

  /** The Check button: the office asks the local service whether it answers and has the model. */
  checkLocalFun(): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "local_fun_check" }));
    return true;
  }

  /** Sends an owner decision (hire, decline, rename, let-go, etc.) for a waiting or hired agent. */
  sendHireAction(agentId: string, action: HireAction): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "hire_action", agentId, action }));
    return true;
  }

  /** Hides or restores a project on the Projects tab (reversible; deletes no events). */
  setProjectHidden(project: string, hidden: boolean): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "project_hide", project, hidden }));
    return true;
  }

  /** Asks the office to make a new code, or to change the keys. The answer comes back as `code_result`. */
  makeCode(what: "new" | "change-keys"): boolean {
    if (!this.live || this.socket === undefined) return false;
    this.socket.send(JSON.stringify({ type: "code_make", what }));
    return true;
  }

  /**
   * Asks the office for the code, for Show or Copy. Resolves with the code (kept by the caller only as long as it
   * is on screen or on the clipboard), or with nothing when there is none or the connection is not live.
   */
  revealCode(): Promise<string | null> {
    if (!this.live || this.socket === undefined) return Promise.resolve(null);
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        const at = this.codeAsks.indexOf(done);
        if (at >= 0) this.codeAsks.splice(at, 1);
        resolve(null);
      }, 10_000);
      const done = (code: string | null) => {
        clearTimeout(timer);
        resolve(code);
      };
      this.codeAsks.push(done);
      this.socket?.send(JSON.stringify({ type: "code_reveal" }));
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
