import {
  deskFor,
  freeName,
  hiredRosterAgents,
  lookFor,
  MAX_HIRED,
  MAX_WAITING,
  seatTeam,
  tierOf,
  StrangerHold,
  teamFrom,
  TEAM_DEFAULT_MODEL,
  type AgentLook,
  type HireRecord,
  type Introduction,
  type RosterAgent,
  type SeatedMember,
} from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";

/** What the gate needs to know about a note: who it is from, which note, and where it came from. */
export interface GateNote {
  readonly agentId: string;
  readonly eventId?: string;
  readonly source?: string;
}

/** What the office does with a note (new-agents-join-office). */
export type Verdict = "record" | "hold" | "drop";

export interface HireDeskDeps<Note extends GateNote> {
  readonly book: { load(): HireRecord[]; save(record: HireRecord): void };
  readonly bus: EventBus<OfficeMessage>;
  /** The team file's agents, as they are now. */
  readonly fileAgents: () => readonly RosterAgent[];
  readonly teamDefault?: string;
  readonly readDefinition?: (file: string) => string | undefined;
  readonly loadSeats: () => Map<string, number>;
  readonly saveSeats: (seats: ReadonlyMap<string, number>) => void;
  /** The team every window and part of the office reads. Changed in place, so no part has to be rebuilt. */
  readonly team: SeatedMember[];
  /** Who sits where for office life; changed in place for the same reason. */
  readonly seats: Map<string, number>;
  readonly now: () => number;
  /** Tells the relay the owner's answer so every computer follows. Left out, the office is alone. */
  readonly publish?: (record: HireRecord, introduced: boolean) => void;
  /**
   * Records the owner's standing approval for a model that needs her OK (Opus or Fable); pressing Hire is that OK.
   * The office never changes the agent's real model: it only alerts when a later note shows one she did not approve.
   */
  readonly approveModel?: (agentId: string, model: string) => void;
  /** Gives a held note back to the office's normal way in, once its agent is hired. */
  readonly join?: (note: Note) => void;
}

/** What the Needs-you cards and the Control tower read. */
export interface HiresView {
  readonly waiting: readonly HireRecord[];
  readonly hired: readonly HireRecord[];
  /** Names that report but never introduced themselves, each asked about once. */
  readonly strangers: readonly string[];
  /** Let-go agents whose task still reports: listed once each. */
  readonly stillReporting: readonly string[];
}

export type HireResult = "ok" | "not-found" | "name-taken" | "limit-reached";
export type LocalIntroduceResult = "taken" | "already-known" | "too-many-waiting";

/**
 * The owner's hired agents (new-agents-join-office): the list, the desks, who may report, and the strangers.
 * It owns no storage and no network: the book, the relay and the bus are handed in (Dependency Inversion), so the
 * rules are tested with fakes. It rebuilds the team list in place after every change, which is how a hire appears
 * with no restart.
 */
export class HireDesk<Note extends GateNote = GateNote> {
  private readonly deps: HireDeskDeps<Note>;
  private readonly records = new Map<string, HireRecord>();
  private readonly reported = new Set<string>();
  private readonly holds = new StrangerHold<Note>();
  private readonly cannotRecord = new Set<string>();
  private readonly still = new Set<string>();

  constructor(deps: HireDeskDeps<Note>) {
    this.deps = deps;
    for (const record of deps.book.load()) this.records.set(record.agentId, record);
  }

  /** The file's agents and the hired ones, as the office's roster. */
  agents(): RosterAgent[] {
    const { teamDefault = TEAM_DEFAULT_MODEL } = this.deps;
    return [...this.deps.fileAgents(), ...hiredRosterAgents(this.sorted(), teamDefault, this.reported)];
  }

  /** Notes the history already holds from this agent, so a hire that has reported is not shown as new. */
  markReported(agentId: string): void {
    this.reported.add(agentId);
  }

  /** Makes the team list match the roster now, keeping every desk anyone already has. */
  rebuild(): void {
    const { team, seats } = seatTeam(
      teamFrom(this.agents(), this.deps.readDefinition),
      this.deps.loadSeats(),
    );
    this.deps.saveSeats(seats);
    this.deps.team.splice(0, this.deps.team.length, ...team);
    this.deps.seats.clear();
    for (const [id, seat] of seats) this.deps.seats.set(id, seat);
    this.deps.bus.publish({ kind: "team_changed" });
  }

  view(): HiresView {
    const all = this.sorted();
    const asked = new Set(this.records.keys());
    return {
      waiting: all.filter((r) => r.status === "pending"),
      hired: all.filter((r) => r.status === "hired"),
      strangers: this.holds.names(this.deps.now()).filter((name) => !asked.has(name)),
      stillReporting: [...this.still].sort(),
    };
  }

  funBudget(agentId: string): boolean {
    return this.records.get(agentId)?.status === "hired" && this.records.get(agentId)?.funBudget === true;
  }

  /** The relay's list changed (or this office just started): take what it says about requests and hires. */
  takeFromRelay(records: readonly HireRecord[]): void {
    const fileIds = new Set(this.deps.fileAgents().map((a) => a.id));
    let teamChanged = false;
    for (const record of records) {
      // The team file always wins: a hire can never take the place of, or change, one of the file's agents.
      if (fileIds.has(record.agentId)) continue;
      const before = this.records.get(record.agentId);
      this.records.set(record.agentId, this.withLookAndDesk(record, before));
      this.deps.book.save(this.records.get(record.agentId) as HireRecord);
      if (before?.status === "hired" || record.status === "hired") teamChanged = true;
      if (record.status === "hired" && before?.status !== "hired") this.joinHeld(record.agentId);
    }
    if (teamChanged) this.rebuild();
    else this.deps.bus.publish({ kind: "hires_changed" });
  }

  /** Takes an introduction from a project on this computer and queues it as pending (never hires). */
  introduce(introduction: Introduction): LocalIntroduceResult {
    if (this.deps.fileAgents().some((a) => a.id === introduction.agentId)) return "already-known";
    const existing = this.records.get(introduction.agentId);
    if (existing !== undefined && (existing.status === "hired" || existing.status === "retired"))
      return "already-known";
    if (existing?.status !== "pending" && this.count("pending") >= MAX_WAITING) return "too-many-waiting";
    const { name } = freeName(introduction.name, this.namesExcept(introduction.agentId));
    const record: HireRecord = {
      agentId: introduction.agentId,
      status: "pending",
      name,
      introduction,
      funBudget: false,
    };
    this.records.set(record.agentId, record);
    this.deps.book.save(record);
    this.deps.publish?.(record, true);
    this.deps.bus.publish({ kind: "hires_changed" });
    return "taken";
  }

  hire(agentId: string): HireResult {
    const record = this.records.get(agentId);
    if (record === undefined || record.status === "declined") return "not-found";
    if (record.status === "hired") return "ok";
    if (this.count("hired") >= MAX_HIRED) return "limit-reached";
    const taken = this.namesExcept(agentId);
    const { name } = freeName(record.name, taken);
    this.change({ ...record, status: "hired", name });
    const { model } = record.introduction;
    if (model !== undefined && tierOf(model) === "needs-ok") this.deps.approveModel?.(agentId, model);
    this.joinHeld(agentId);
    return "ok";
  }

  decline(agentId: string): HireResult {
    const record = this.records.get(agentId);
    if (record?.status !== "pending") return "not-found";
    this.holds.take(agentId, this.deps.now());
    this.change({ ...record, status: "declined" }, false);
    return "ok";
  }

  /** Lets a hire go: it leaves the team and frees its desk; its record and past notes stay. */
  letGo(agentId: string): HireResult {
    const record = this.records.get(agentId);
    if (record?.status !== "hired") return "not-found";
    this.change({ ...record, status: "retired" });
    return "ok";
  }

  rename(agentId: string, name: string): HireResult {
    const record = this.records.get(agentId);
    if (record === undefined || record.status === "declined") return "not-found";
    if (this.namesExcept(agentId).some((taken) => taken.toLowerCase() === name.toLowerCase()))
      return "name-taken";
    this.change({ ...record, name });
    return "ok";
  }

  changeLook(agentId: string, look: AgentLook): HireResult {
    const record = this.records.get(agentId);
    if (record === undefined || record.status === "declined") return "not-found";
    this.change({ ...record, look: { ...record.look, ...look } });
    return "ok";
  }

  setFunBudget(agentId: string, on: boolean): HireResult {
    const record = this.records.get(agentId);
    if (record === undefined || record.status === "declined") return "not-found";
    this.change({ ...record, funBudget: on });
    return "ok";
  }

  /**
   * What the office does with a note from `note.agentId`: record it, hold it aside (a stranger, or a request not yet
   * answered), or drop it (a let-go or declined agent). Notes from the file's team and from an older cloud
   * reporter's `cloud:` ids always go through.
   */
  gate(note: Note): Verdict {
    const id = note.agentId;
    if (id.startsWith("cloud:") || this.deps.fileAgents().some((a) => a.id === id)) return "record";
    const record = this.records.get(id);
    if (record?.status === "hired") {
      if (!this.reported.has(id)) {
        this.reported.add(id);
        this.rebuild();
      }
      return "record";
    }
    if (record?.status === "retired") {
      this.still.add(id);
      return "drop";
    }
    if (record?.status === "declined") return "drop";
    this.holds.hold(note, this.deps.now());
    return "hold";
  }

  /** The owner said hire to "someone unknown is reporting": it introduces itself from where its notes came from. */
  hireStranger(agentId: string): HireResult {
    if (!this.holds.names(this.deps.now()).includes(agentId)) return "not-found";
    const held = this.holds.take(agentId, this.deps.now());
    const source = held[0]?.source;
    const runsOn: Introduction["runsOn"] =
      source === "scheduled_task" ? "scheduled" : source === "claude_code_hook" ? "local" : "cloud";
    const { name } = freeName(undefined, this.namesExcept(agentId));
    const introduction: Introduction = { agentId, runsOn, signOff: [] };
    this.records.set(agentId, { agentId, status: "pending", name, introduction, funBudget: false });
    // Put the held notes back so `hire` can join them like any other request's.
    for (const note of held) this.holds.hold(note, this.deps.now());
    this.deps.publish?.(this.records.get(agentId) as HireRecord, true);
    return this.hire(agentId);
  }

  ignoreStranger(agentId: string): void {
    this.holds.ignore(agentId);
    this.deps.bus.publish({ kind: "hires_changed" });
  }

  private sorted(): HireRecord[] {
    return [...this.records.values()].sort((a, b) => a.agentId.localeCompare(b.agentId));
  }

  private count(status: HireRecord["status"]): number {
    return [...this.records.values()].filter((r) => r.status === status).length;
  }

  /** Every name in use by the team file and by hires other than `agentId`; a let-go agent keeps its name for a re-hire. */
  private namesExcept(agentId: string): string[] {
    return [
      ...this.deps.fileAgents().flatMap((a) => (a.name === undefined ? [] : [a.name])),
      ...[...this.records.values()]
        .filter((r) => r.agentId !== agentId && (r.status === "hired" || r.status === "retired"))
        .map((r) => r.name),
    ];
  }

  /** A look and desk items from the fixed tables, chosen once and kept (so a re-hire brings them back). */
  private withLookAndDesk(record: HireRecord, before: HireRecord | undefined): HireRecord {
    if (record.status === "pending" || record.status === "declined") return record;
    const existingLooks = [
      ...this.deps.fileAgents().flatMap((a) => (a.look === undefined ? [] : [a.look])),
      ...[...this.records.values()].flatMap((r) =>
        r.agentId === record.agentId || r.look === undefined ? [] : [r.look],
      ),
    ];
    return {
      ...record,
      look: record.look ?? before?.look ?? lookFor(record.agentId, existingLooks),
      desk: record.desk ?? before?.desk ?? deskFor(record.agentId),
    };
  }

  private change(next: HireRecord, rebuild = true): void {
    const record = this.withLookAndDesk(next, this.records.get(next.agentId));
    this.records.set(record.agentId, record);
    this.deps.book.save(record);
    this.deps.publish?.(record, false);
    if (rebuild) this.rebuild();
    else this.deps.bus.publish({ kind: "hires_changed" });
  }

  private joinHeld(agentId: string): void {
    for (const note of this.holds.take(agentId, this.deps.now())) this.deps.join?.(note);
  }
}
