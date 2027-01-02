import type {
  Connections,
  HeardProject,
  LibraryCard,
  LibraryDetail,
  LibraryAddressView,
  LibraryHistoryEntry,
  LibraryResult,
  PullRequestReading,
  SeatedMember,
} from "@parks-and-recs/core";
import type { AgentVersions } from "./agent-versions.ts";
import { createStore } from "zustand/vanilla";
import type { CloudCrewFlag, ConnectionEvent, ConnectionStatus } from "../live/office-connection.ts";
import {
  CEO_LOOK,
  type AgentView,
  type FullLook,
  type Question,
  type ModelRules,
  NO_MODEL_RULES,
  BUDGET_OFF,
  starOf,
  thoughtOf,
  walletOf,
  type Budget,
  NO_WORK,
  workOf,
  NO_PLAN,
  type PlanView,
  type AgentWork,
  type WorkView,
  NO_OFFICE_CODE,
  type CodeResult,
  type LocalFunView,
  NO_FREE_TIME,
  type FreeTimeView,
  type OfficeCodeView,
  NO_HIRES,
  NO_RELEASES,
  type HireActionResult,
  type HiresView,
  type ReleasesView,
} from "../office-model/index.ts";
import {
  ALERTS_ON,
  FIRST_HIRE_SEAT,
  harnessFor,
  outsideToolOf,
  projectLabel,
  type ChatLine,
  type FeatureView,
  type NeedsYouAlerts,
  type ProjectAliases,
  type ProjectNames,
  type ThreadBoard,
} from "@parks-and-recs/core";

/** No thread in line and none with no feature, until the office says. */
const NO_THREADS: ThreadBoard = { lone: [], waiting: [] };
const NO_PULL_REQUESTS: PullRequestReading = { status: "not_connected", records: [] };

/** The chat shows the office's newest lines; the office keeps today's chat, so a reload shows the same ones. */
export const CHAT_LIMIT = 100;

export interface OfficeState {
  readonly status: ConnectionStatus;
  /** Which release the office is ("v0.7.0", or "dev"); unknown until the office first answers. */
  readonly version: string | undefined;
  /** The first release this page saw: the code it runs is that one, whatever the office reports later. */
  readonly loadedVersion: string | undefined;
  /** Whether the Chat box holds text that is not sent yet (the new-version note then warns before a reload). */
  readonly chatHasText: boolean;
  /** This computer's name when the office shares with your other computers ("Home-PC"); otherwise unknown. */
  readonly device: string | undefined;
  /** Who is on the team, in roster order, with their desks. */
  readonly team: readonly SeatedMember[];
  /** The latest state of each agent, by id. */
  readonly agents: ReadonlyMap<string, AgentView>;
  /** The agent whose card is open, if any. */
  readonly selected: string | undefined;
  /** The system asks for less motion: characters change pose without moving animations. */
  readonly reducedMotion: boolean;
  /** Your own look, as you chose it in "Your look" (long dark hair until you do). */
  readonly ceoLook: FullLook;
  /** Whether your own card (with "Your look") is open. Only one card shows at a time. */
  readonly youOpen: boolean;
  /** The replies you pressed "Got it" on, in this browser (see `seenKey`). */
  readonly seen: ReadonlySet<string>;
  /** Open approvals you may answer from Needs you (answering from the office is on). Never saved. */
  readonly questions: readonly Question[];
  /** The office's chat (newest last): work lines, life lines and fun-token talk, all said by the office. */
  readonly chat: readonly ChatLine[];
  /** The office's own token budget: the Tokens tab, wallets, thoughts and the star. Off until the office says. */
  readonly budget: Budget;
  /** Whether the office is set up to hear the Cloud crew, so Team can say "not set up" or "none right now". */
  readonly cloudCrew: CloudCrewFlag;
  /** The model rule: your standing approvals and open alerts (none until the office says). */
  readonly modelRules: ModelRules;
  /** Your "Needs you alerts" switches, as the office keeps them for every window (all on until it says). */
  readonly alerts: NeedsYouAlerts;
  /** Work tokens per agent, counted by the office from the session logs (none until the office says). */
  readonly work: WorkView;
  /** The plan meter: whether the office's status line is on, and its last reading (show-work-tokens). */
  readonly plan: PlanView;
  /** Every feature the office has seen, with its stage and what it waits for (work-pipeline). */
  readonly features: readonly FeatureView[];
  /** What the office can read of pull requests, read-only; not connected until it says (read-pr-state-for-phases). */
  readonly pullRequests: PullRequestReading;
  /** Threads in line for a teammate and threads with no feature or no role (seat-threads-by-role). */
  readonly threads: ThreadBoard;
  /** Projects heard of in the last 30 days, kept by the office (Projects tab). Undefined until it says. */
  readonly projects: readonly HeardProject[] | undefined;
  /** The names you gave projects, kept by the office for every window (none until you rename one). */
  readonly projectNames: ProjectNames;
  /** Which project each project is shown under, by the office's own names ("Show under"). */
  readonly projectAliases: ProjectAliases;
  /** Projects hidden from the main Projects grid (reversible; never deletes data). */
  readonly projectHidden: readonly string[];
  /** The office's last "no" to a Show under choice, shown on that card. */
  readonly showUnderRefused: { readonly project: string; readonly reason: string } | undefined;
  /** The Office code card and requests to join, as the office keeps them. Never the code. */
  readonly officeCode: OfficeCodeView;
  /** Local fun on this computer, as the office keeps it. Nothing until an office that knows it sends it. */
  readonly localFun: LocalFunView | undefined;
  /** The last Local fun switch could not be saved; cleared by the next picture from the office. */
  readonly localFunFailed: boolean;
  /** The Free-time log (local-free-time-choices); empty before an office that knows it. */
  readonly freeTime: FreeTimeView;
  /** Rosa's releases, as the office keeps them (rosa-releases-any-project). */
  readonly releases: ReleasesView;
  /** Waiting introductions and hired teammates (hire-cards-and-local-introduction). */
  readonly hires: HiresView;
  /** The office's last answer to a hire_action sent from this window. */
  readonly hireActionResult: HireActionResult | undefined;
  readonly clearHireActionResult: () => void;
  /** What is and is not connected, for the Connections card. Nothing until an office that knows sends it. */
  readonly connections: Connections | undefined;
  /** The agent library's cards for the Details page. */
  readonly library: readonly LibraryCard[];
  /** The agent whose pop-up is open: its words arrive after the office answers (null: it has none). */
  readonly libraryOpen: { readonly slug: string; readonly agent?: LibraryDetail | null } | undefined;
  /** The office's last answer to a save, create or reset in this window. */
  readonly libraryResult: LibraryResult | undefined;
  readonly clearLibraryResult: () => void;
  /** The library address the office told this window, once it did. */
  readonly libraryAddress: LibraryAddressView | undefined;
  /** The kept versions of the open agent, once the office sent them. */
  readonly libraryHistory:
    { readonly slug: string; readonly versions: readonly LibraryHistoryEntry[] } | undefined;
  readonly openLibrary: (slug: string) => void;
  readonly closeLibrary: () => void;
  /** Each library agent's current version by name, so a row can say a newer one exists. */
  readonly agentVersions: AgentVersions;
  /** What came of your last "Make a new code" or "Change the keys". */
  readonly codeResult: CodeResult | undefined;
  /** The office's last "no" to a rename (name taken or not allowed), until the next rename or news. */
  readonly renameRefused: { readonly project: string; readonly reason: string } | undefined;
}

export interface OfficeActions {
  /** Feeds one event from OfficeConnection into the store: the only way office data gets in. */
  readonly apply: (event: ConnectionEvent) => void;
  /** Arrow-function properties (not methods), so passing `select` around keeps working. */
  readonly select: (agentId: string | undefined) => void;
  readonly setReducedMotion: (reduced: boolean) => void;
  readonly setChatHasText: (hasText: boolean) => void;
  /** Changes your look and saves it in this browser. */
  readonly setCeoLook: (look: FullLook) => void;
  readonly openYou: (open: boolean) => void;
  /** "Got it" on a For you entry: hides that reply and saves the choice in this browser. */
  readonly markSeen: (key: string) => void;
}

/** What the store gets from the composition root: your saved look, and how to save a new one. */
export interface OfficeStoreDeps {
  readonly ceoLook?: FullLook;
  readonly saveCeoLook?: (look: FullLook) => void;
  readonly seen?: ReadonlySet<string>;
  readonly saveSeen?: (seen: ReadonlySet<string>) => void;
}

export type OfficeStore = ReturnType<typeof createOfficeStore>;

/** One agent as the panels show it: roster details plus live state. */
export interface AgentRow extends AgentView {
  readonly title: string;
  /** The project as the office names it before you rename anything (what a rename is keyed by). `project` is the name shown. */
  readonly projectKey?: string;
  readonly member: SeatedMember;
  /** Agent of the Week: a ★ by the name. */
  readonly star?: true;
  /** Its fun wallet today, "1.2k / 10k", while the fun budget is on. */
  readonly wallet?: string;
  /** Its latest evening thought ("Today's thought"). */
  readonly thought?: string;
  /** Its work tokens today and this week, once any were reported (show-work-tokens). */
  readonly work?: AgentWork;
}

/**
 * The window's single source of truth. A factory (not a global) so every test gets a fresh store.
 * Zustand lets the DOM panels and the 3D scene each subscribe to just the part they draw.
 */
export function createOfficeStore({
  ceoLook = CEO_LOOK,
  saveCeoLook,
  seen = new Set(),
  saveSeen,
}: OfficeStoreDeps = {}) {
  return createStore<OfficeState & OfficeActions>()((set, get) => ({
    status: "connecting",
    version: undefined,
    loadedVersion: undefined,
    chatHasText: false,
    device: undefined,
    team: [],
    agents: new Map(),
    selected: undefined,
    reducedMotion: false,
    ceoLook,
    youOpen: false,
    seen,
    questions: [],
    chat: [],
    budget: BUDGET_OFF,
    cloudCrew: { on: false },
    modelRules: NO_MODEL_RULES,
    alerts: ALERTS_ON,
    work: NO_WORK,
    plan: NO_PLAN,
    features: [],
    pullRequests: NO_PULL_REQUESTS,
    threads: NO_THREADS,
    projects: undefined,
    projectNames: {},
    projectAliases: {},
    projectHidden: [],
    showUnderRefused: undefined,
    officeCode: NO_OFFICE_CODE,
    localFun: undefined,
    localFunFailed: false,
    freeTime: NO_FREE_TIME,
    releases: NO_RELEASES,
    hires: NO_HIRES,
    hireActionResult: undefined,
    clearHireActionResult: () => {
      set({ hireActionResult: undefined });
    },
    connections: undefined,
    library: [],
    libraryOpen: undefined,
    libraryResult: undefined,
    libraryHistory: undefined,
    libraryAddress: undefined,
    clearLibraryResult: () => {
      set({ libraryResult: undefined });
    },
    agentVersions: {},
    codeResult: undefined,
    renameRefused: undefined,
    markSeen: (key) => {
      const next = new Set(get().seen).add(key);
      set({ seen: next });
      saveSeen?.(next);
    },
    apply: (event) => {
      switch (event.type) {
        case "status":
          set({ status: event.status });
          return;
        case "snapshot":
          set({
            version: event.version,
            // Only the first release the office names is kept; a later one means this page is out of date.
            loadedVersion: get().loadedVersion ?? event.version,
            device: event.device,
            team: event.team,
            agents: new Map(event.agents.map((a) => [a.agentId, a])),
            questions: event.questions ?? [],
            budget: event.budget ?? BUDGET_OFF,
            cloudCrew: event.cloudCrew ?? { on: false },
            // The office's own chat: the same lines in every tab and after every reload.
            chat: (event.chat ?? []).slice(-CHAT_LIMIT),
            modelRules: event.modelRules ?? NO_MODEL_RULES,
            alerts: event.alerts ?? ALERTS_ON,
            work: event.work ?? NO_WORK,
            plan: event.plan ?? NO_PLAN,
            features: event.features ?? [],
            pullRequests: event.pullRequests ?? NO_PULL_REQUESTS,
            threads: event.threads ?? NO_THREADS,
            projects: event.projects,
            projectNames: event.projectNames ?? {},
            projectAliases: event.projectAliases ?? {},
            projectHidden: event.projectHidden ?? [],
            officeCode: event.officeCode ?? NO_OFFICE_CODE,
            localFun: event.localFun,
            localFunFailed: false,
            freeTime: event.freeTime ?? NO_FREE_TIME,
            releases: event.releases ?? NO_RELEASES,
            hires: event.hires ?? NO_HIRES,
            hireActionResult: undefined,
            connections: event.connections,
            library: event.library ?? [],
            agentVersions: event.agentVersions ?? {},
          });
          return;
        case "releases":
          set({ releases: event.releases });
          return;
        case "hires":
          set({ hires: event.hires });
          return;
        case "hire_action_result":
          set({ hireActionResult: event.result });
          return;
        case "connections":
          set({ connections: event.connections });
          return;
        case "library_address":
          set({ libraryAddress: event.view });
          return;
        case "library_history":
          if (get().libraryOpen?.slug === event.slug)
            set({ libraryHistory: { slug: event.slug, versions: event.versions } });
          return;
        case "library_result":
          set({ libraryResult: event.result });
          return;
        case "library":
          set({ library: event.library });
          return;
        case "library_agent": {
          // Only the agent whose pop-up is open takes the answer; a late answer after closing changes nothing.
          const open = get().libraryOpen;
          if (open?.slug === event.slug) set({ libraryOpen: { slug: event.slug, agent: event.agent } });
          return;
        }
        case "agent_versions":
          set({ agentVersions: event.agentVersions });
          return;
        case "office_code":
          set({ officeCode: event.officeCode });
          return;
        case "local_fun":
          set({ localFun: event.localFun, localFunFailed: false });
          return;
        case "local_fun_failed":
          set({ localFunFailed: true });
          return;
        case "free_time":
          set({ freeTime: event.freeTime });
          return;
        case "code_result":
          set({
            codeResult: {
              what: event.what,
              ok: event.ok,
              ...(event.why !== undefined ? { why: event.why } : {}),
            },
          });
          return;
        case "code":
          // Never kept: the connection hands the code only to whoever asked.
          return;
        case "projects":
          set({ projects: event.projects });
          return;
        case "project_names":
          set({ projectNames: event.names, renameRefused: undefined });
          return;
        case "project_aliases":
          set({ projectAliases: event.aliases, showUnderRefused: undefined });
          return;
        case "project_hidden":
          set({ projectHidden: event.hidden });
          return;
        case "show_under_refused":
          set({ showUnderRefused: { project: event.project, reason: event.reason } });
          return;
        case "rename_refused":
          set({ renameRefused: { project: event.project, reason: event.reason } });
          return;
        case "alerts":
          // The office's echo of a change, from this window or another: the office stays the source of truth.
          set({ alerts: event.alerts });
          return;
        case "team":
          set({ team: event.team });
          return;
        case "pull_requests":
          set({ pullRequests: event.pullRequests });
          return;
        case "features":
          set({ features: event.features });
          return;
        case "threads":
          set({ threads: event.threads });
          return;
        case "work":
          set({ work: event.work });
          return;
        case "plan":
          set({ plan: event.plan });
          return;
        case "model_rules":
          set({ modelRules: event.modelRules });
          return;
        case "budget":
          set({ budget: event.budget });
          return;
        case "cloud_crew":
          set({ cloudCrew: event.cloudCrew });
          return;
        case "chat":
          set((state) => ({ chat: [...state.chat, event.line].slice(-CHAT_LIMIT) }));
          return;
        case "life":
          // Drawn by the life store, not kept here: status and panels never wait for life.
          return;
        case "questions":
          set({ questions: event.questions });
          return;
        case "agent":
          set((state) => ({ agents: new Map(state.agents).set(event.agent.agentId, event.agent) }));
          return;
      }
    },
    openLibrary: (slug) => {
      set({ libraryOpen: { slug }, libraryResult: undefined, libraryHistory: undefined });
    },
    closeLibrary: () => {
      set({ libraryOpen: undefined, libraryHistory: undefined });
    },
    select: (agentId) => {
      set(agentId === undefined ? { selected: undefined } : { selected: agentId, youOpen: false });
    },
    openYou: (open) => {
      set(open ? { youOpen: true, selected: undefined } : { youOpen: false });
    },
    setCeoLook: (look) => {
      set({ ceoLook: look });
      saveCeoLook?.(look);
    },
    setChatHasText: (hasText) => {
      set({ chatHasText: hasText });
    },
    setReducedMotion: (reduced) => {
      set({ reducedMotion: reduced });
    },
  }));
}

/**
 * Every agent on the roster, in roster order. Cloud work arrives under the teammate who did it, so it shows at
 * their own desk and nobody new appears. An agent the office has no news of yet shows as free.
 */
export function rowsOf(
  state: Pick<OfficeState, "team" | "agents"> & {
    readonly projectNames?: ProjectNames | undefined;
    readonly device?: string | undefined;
    readonly budget?: Budget | undefined;
    readonly work?: WorkView | undefined;
  },
): AgentRow[] {
  const budget = state.budget ?? BUDGET_OFF;
  const work = state.work ?? NO_WORK;
  const names = state.projectNames ?? {};
  const team = state.team.map((member) => {
    const wallet = walletOf(budget, member.agentId);
    const thought = thoughtOf(budget, member.agentId);
    const used = workOf(work, member.agentId);
    const placedAgent = placed(
      state.agents.get(member.agentId) ?? { agentId: member.agentId, state: "idle" as const },
      state.device,
    );
    return {
      ...placedAgent,
      // Every screen shows the project by the name you gave it; `projectKey` keeps the office's own for renaming.
      ...(placedAgent.project !== undefined
        ? { project: projectLabel(placedAgent.project, names), projectKey: placedAgent.project }
        : {}),
      title: member.title,
      member,
      ...(starOf(budget) === member.agentId ? { star: true as const } : {}),
      ...(wallet === undefined ? {} : { wallet }),
      ...(thought === undefined ? {} : { thought }),
      ...(used === undefined ? {} : { work: used }),
    };
  });
  return [...team, ...extraRows(state, team)];
}

/** The model the roster sets for a role, found on the teammate who holds it. */
const roleModel = (team: readonly AgentRow[], skill: string | undefined) =>
  skill === undefined ? undefined : team.find((row) => row.agentId === skill)?.member.model;

/**
 * Extra teammates (one-teammate-per-thread): people the team list does not have. Each takes the next free
 * new-hires desk, in name order, so the same extras sit at the same desks on every window. They are shown only
 * while the office still sends them as extras; their leaving is a note with no `extra` on it.
 */
function extraRows(
  state: Pick<OfficeState, "agents"> & {
    readonly device?: string | undefined;
    readonly budget?: Budget | undefined;
    readonly work?: WorkView | undefined;
  },
  team: readonly AgentRow[],
): AgentRow[] {
  const work = state.work ?? NO_WORK;
  const used = new Set(team.map((row) => row.member.seat));
  let seat = FIRST_HIRE_SEAT;
  const extras = [...state.agents.values()]
    .filter((agent) => agent.extra !== undefined)
    .sort((a, b) => a.agentId.localeCompare(b.agentId));
  return extras.map((agent) => {
    while (used.has(seat)) seat += 1;
    used.add(seat);
    const extra = agent.extra as NonNullable<AgentView["extra"]>;
    const modelFor = roleModel(team, extra.skill);
    const member: SeatedMember = {
      agentId: agent.agentId,
      name: extra.name,
      title:
        extra.kind === undefined
          ? (agent.outsideTool ?? "Extra teammate")
          : extra.kind === "codex-session"
            ? "Codex"
            : (outsideToolOf(extra.kind) ?? "Extra teammate"),
      kind: extra.kind ?? "extra",
      // The same words as for any teammate: where it runs and, for outside tools, the tool's chip.
      harness: harnessFor({ kind: extra.kind ?? "claude-code-subagent", signOff: [] }, undefined),
      desk: extra.desk,
      look: extra.look,
      seat,
      // Hired for a role, they run on that role's model until their own thread says which one it is.
      ...(modelFor === undefined ? {} : { model: modelFor }),
    };
    const worked = workOf(work, agent.agentId);
    return {
      ...placed(agent, state.device),
      title: member.title,
      member,
      ...(worked === undefined ? {} : { work: worked }),
    };
  });
}

/**
 * One office on all your computers: a session from another computer already carries its name; when this office
 * shares, its own sessions get this computer's name too, so a card can say "Runs on Home-PC". Cloud work (the
 * agent's or one of its places) is left alone, and an office that does not share names no computer.
 */
function placed(agent: AgentView, here: string | undefined): AgentView {
  if (here === undefined) return agent;
  const local = agent.runsIn !== "cloud" && !(agent.state === "idle" && agent.device === undefined);
  return {
    ...agent,
    ...(local ? { device: agent.device ?? here } : {}),
    ...(agent.places
      ? {
          places: agent.places.map((place) =>
            place.cloud ? place : { ...place, device: place.device ?? here },
          ),
        }
      : {}),
  };
}
