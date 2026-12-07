import type { SeatedMember } from "@parks-and-recs/core";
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
} from "../office-model/index.ts";
import { echoes, workLine, type ChatLine } from "../office-model/chat/work-line.ts";

/** The chat keeps the newest lines of this window only; it is never saved. */
export const CHAT_LIMIT = 100;

export interface OfficeState {
  readonly status: ConnectionStatus;
  /** Which release the office is ("v0.7.0", or "dev"); unknown until the office first answers. */
  readonly version: string | undefined;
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
  /** The office chat (newest last): work lines from real work and social lines from free time. */
  readonly chat: readonly ChatLine[];
  /** The office's own token budget: the Tokens tab, wallets, thoughts and the star. Off until the office says. */
  readonly budget: Budget;
  /** Whether the office is set up to hear the Cloud crew, so Team can say "not set up" or "none right now". */
  readonly cloudCrew: CloudCrewFlag;
  /** The model rule: your standing approvals and open alerts (none until the office says). */
  readonly modelRules: ModelRules;
}

export interface OfficeActions {
  /** Feeds one event from OfficeConnection into the store: the only way office data gets in. */
  readonly apply: (event: ConnectionEvent) => void;
  /** Arrow-function properties (not methods), so passing `select` around keeps working. */
  readonly select: (agentId: string | undefined) => void;
  readonly setReducedMotion: (reduced: boolean) => void;
  /** Changes your look and saves it in this browser. */
  readonly setCeoLook: (look: FullLook) => void;
  readonly openYou: (open: boolean) => void;
  /** "Got it" on a For you entry: hides that reply and saves the choice in this browser. */
  readonly markSeen: (key: string) => void;
  /** Adds a line to the chat, dropping the oldest past the limit. */
  readonly say: (line: ChatLine) => void;
}

/** What the store gets from the composition root: your saved look, and how to save a new one. */
export interface OfficeStoreDeps {
  readonly ceoLook?: FullLook;
  readonly saveCeoLook?: (look: FullLook) => void;
  readonly seen?: ReadonlySet<string>;
  readonly saveSeen?: (seen: ReadonlySet<string>) => void;
  /** The clock for chat times; `Date.now` unless a test picks one. */
  readonly now?: () => number;
}

export type OfficeStore = ReturnType<typeof createOfficeStore>;

/** One agent as the panels show it: roster details plus live state. */
export interface AgentRow extends AgentView {
  readonly title: string;
  readonly member: SeatedMember;
  /** Agent of the Week: a ★ by the name. */
  readonly star?: true;
  /** Its fun wallet today, "1.2k / 10k", while the fun budget is on. */
  readonly wallet?: string;
  /** Its latest evening thought ("Today's thought"). */
  readonly thought?: string;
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
  now = Date.now,
}: OfficeStoreDeps = {}) {
  // A work line the same agent said word for word in the last 10 minutes is an echo, and is left out.
  const added = (chat: readonly ChatLine[], line: ChatLine | undefined) =>
    line === undefined || echoes(chat, line) ? chat : [...chat, line].slice(-CHAT_LIMIT);
  return createStore<OfficeState & OfficeActions>()((set, get) => ({
    status: "connecting",
    version: undefined,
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
    say: (line) => {
      set((state) => ({ chat: added(state.chat, line) }));
    },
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
            device: event.device,
            team: event.team,
            agents: new Map(event.agents.map((a) => [a.agentId, a])),
            questions: event.questions ?? [],
            budget: event.budget ?? BUDGET_OFF,
            cloudCrew: event.cloudCrew ?? { on: false },
            modelRules: event.modelRules ?? NO_MODEL_RULES,
          });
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
        case "say":
          // Evening thoughts and the star's thank-you: written from the budget, so marked "fun tokens".
          set((state) => ({
            chat: added(state.chat, {
              at: now(),
              from: event.line.from,
              text: event.line.text,
              kind: "social",
              fun: true,
            }),
          }));
          return;
        case "questions":
          set({ questions: event.questions });
          return;
        case "agent":
          set((state) => {
            // Only changes say something, so the first picture never fills the log with old news.
            const nameOf = (agentId: string) => {
              const member = state.team.find((m) => m.agentId === agentId);
              return member?.name ?? member?.title ?? agentId;
            };
            const line = workLine(state.agents.get(event.agent.agentId), event.agent, nameOf, now());
            return {
              agents: new Map(state.agents).set(event.agent.agentId, event.agent),
              chat: added(state.chat, line),
            };
          });
          return;
      }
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
    readonly device?: string | undefined;
    readonly budget?: Budget | undefined;
  },
): AgentRow[] {
  const budget = state.budget ?? BUDGET_OFF;
  const team = state.team.map((member) => {
    const wallet = walletOf(budget, member.agentId);
    const thought = thoughtOf(budget, member.agentId);
    return {
      ...placed(
        state.agents.get(member.agentId) ?? { agentId: member.agentId, state: "idle" as const },
        state.device,
      ),
      title: member.title,
      member,
      ...(starOf(budget) === member.agentId ? { star: true as const } : {}),
      ...(wallet === undefined ? {} : { wallet }),
      ...(thought === undefined ? {} : { thought }),
    };
  });
  return team;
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
