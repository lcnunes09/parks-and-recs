import type { SeatedMember } from "@parks-and-recs/core";
import { createStore } from "zustand/vanilla";
import type { ConnectionEvent, ConnectionStatus } from "../live/office-connection.ts";
import { CEO_LOOK, cloudCrewRows, type AgentView, type FullLook } from "../office-model/index.ts";

export interface OfficeState {
  readonly status: ConnectionStatus;
  /** Which release the office is ("v0.7.0", or "dev"); unknown until the office first answers. */
  readonly version: string | undefined;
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
  readonly member: SeatedMember;
  /** Only for the Cloud crew: which patio desk the member has (see `office-model/cloud-crew.ts`). */
  readonly cloudDesk?: number;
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
    team: [],
    agents: new Map(),
    selected: undefined,
    reducedMotion: false,
    ceoLook,
    youOpen: false,
    seen,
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
            team: event.team,
            agents: new Map(event.agents.map((a) => [a.agentId, a])),
          });
          return;
        case "agent":
          set((state) => ({ agents: new Map(state.agents).set(event.agent.agentId, event.agent) }));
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
 * Every agent on the roster, in roster order, then the Cloud crew members at a patio desk. An agent the office
 * has no news of yet shows as free.
 */
export function rowsOf(state: Pick<OfficeState, "team" | "agents">): AgentRow[] {
  const team = state.team.map((member) => ({
    ...(state.agents.get(member.agentId) ?? { agentId: member.agentId, state: "idle" as const }),
    title: member.title,
    member,
  }));
  return [...team, ...cloudCrewRows(state.agents.values())];
}
