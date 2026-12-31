import {
  MAX_HIRED,
  MAX_WAITING,
  parseIntroduction,
  seatTeam,
  teamFrom,
  type HireRecord,
  type RosterAgent,
  type SeatedMember,
} from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { HireDesk } from "./hire-desk.ts";

const FILE_TEAM: RosterAgent[] = [
  { id: "generalist", kind: "main-session", scheduled: false, name: "Sam" },
  { id: "builder", kind: "claude-code-subagent", scheduled: false, name: "Leo" },
];

const intro = (agentId: string, extra: Record<string, unknown> = {}) => {
  const parsed = parseIntroduction({ agentId, runsOn: "scheduled", ...extra });
  if (!parsed.ok) throw new Error("bad fixture");
  return parsed.introduction;
};
const pending = (agentId: string, name = "Wren", extra: Record<string, unknown> = {}): HireRecord => ({
  agentId,
  status: "pending",
  name,
  introduction: intro(agentId, extra),
  funBudget: false,
});

function setup() {
  const stored = new Map<string, HireRecord>();
  const seatsKept = { value: new Map<string, number>() };
  const told: OfficeMessage[] = [];
  const sent: HireRecord[] = [];
  const joined: string[] = [];
  const approved: string[] = [];
  const bus = new InProcessEventBus<OfficeMessage>();
  bus.subscribe((m) => told.push(m));
  const first = seatTeam(teamFrom(FILE_TEAM), new Map());
  const team: SeatedMember[] = [...first.team];
  const seats = new Map(first.seats);
  const desk = new HireDesk({
    book: {
      load: () => [...stored.values()],
      save: (r) => void stored.set(r.agentId, r),
    },
    bus,
    fileAgents: () => FILE_TEAM,
    loadSeats: () => seatsKept.value,
    saveSeats: (m) => {
      seatsKept.value = new Map(m);
    },
    team,
    seats,
    now: () => 1_000,
    publish: (r) => void sent.push(r),
    approveModel: (id, model) => void approved.push(`${id} ${model}`),
    join: (held) => void joined.push(held.eventId ?? ""),
  });
  return { desk, team, seats, told, sent, stored, joined, approved };
}

describe("HireDesk", () => {
  it("draws nothing for a waiting request", () => {
    const { desk, team } = setup();

    desk.takeFromRelay([pending("watcher")]);

    expect(team.map((m) => m.agentId)).toEqual(["generalist", "builder"]);
    expect(desk.view().waiting.map((r) => r.agentId)).toEqual(["watcher"]);
  });

  it("hires: the team grows in place, at a free desk, with a free name and a look, and the relay is told", () => {
    const { desk, team, seats, sent, told } = setup();
    desk.takeFromRelay([pending("watcher", "Sam")]);

    desk.hire("watcher");

    const hired = team.find((m) => m.agentId === "watcher");
    expect(hired?.name).not.toBe("Sam");
    expect(hired?.look).toBeDefined();
    expect(seats.get("watcher")).toBe(hired?.seat);
    expect(sent.at(-1)).toMatchObject({ agentId: "watcher", status: "hired" });
    expect(told.some((m) => m.kind === "team_changed")).toBe(true);
    expect(desk.agents().find((a) => a.id === "watcher")).toMatchObject({
      newHire: true,
      kind: "hired-agent",
    });
  });

  it("keeps the same desk for as long as it is hired, whatever else changes", () => {
    const { desk, seats } = setup();
    desk.takeFromRelay([pending("a"), pending("b")]);
    desk.hire("a");
    const before = seats.get("a");

    desk.hire("b");
    desk.rename("a", "Juno");

    expect(seats.get("a")).toBe(before);
  });

  it("records a standing approval when the owner hires an agent set up on a bigger model, and none for the default", () => {
    const { desk, approved } = setup();
    desk.takeFromRelay([
      pending("big", "Big", { model: "claude-opus-5-5" }),
      pending("small", "Small", { model: "claude-sonnet-5-5" }),
    ]);

    desk.takeFromRelay([]);
    expect(approved).toEqual([]);
    desk.hire("big");
    desk.hire("small");

    expect(approved).toEqual(["big claude-opus-5-5"]);
  });

  it("declines: nothing is left behind and the relay is told", () => {
    const { desk, team, sent } = setup();
    desk.takeFromRelay([pending("watcher")]);

    desk.decline("watcher");

    expect(desk.view().waiting).toEqual([]);
    expect(team).toHaveLength(2);
    expect(sent.at(-1)?.status).toBe("declined");
  });

  it("lets go: leaves the team, frees the desk, keeps the record, and hiring again brings back the old name and look", () => {
    const { desk, team, seats } = setup();
    desk.takeFromRelay([pending("watcher")]);
    desk.hire("watcher");
    const named = team.find((m) => m.agentId === "watcher");

    desk.letGo("watcher");
    expect(team.map((m) => m.agentId)).not.toContain("watcher");
    expect(seats.has("watcher")).toBe(false);

    desk.hire("watcher");
    const again = team.find((m) => m.agentId === "watcher");
    expect(again?.name).toBe(named?.name);
    expect(again?.look).toEqual(named?.look);
  });

  it("refuses to hire what never introduced itself, and enforces MAX_HIRED = 12", () => {
    const { desk } = setup();

    expect(desk.hire("ghost")).toBe("not-found");
    for (let i = 0; i < MAX_HIRED; i += 1) {
      desk.takeFromRelay([pending(`h${String(i)}`, `N${String(i)}`)]);
      expect(desk.hire(`h${String(i)}`)).toBe("ok");
    }
    desk.takeFromRelay([pending("late", "Late")]);

    expect(desk.hire("late")).toBe("limit-reached");
    expect(desk.view().hired).toHaveLength(MAX_HIRED);
    expect(desk.view().waiting.map((r) => r.agentId)).toEqual(["late"]);
  });

  it("introduces a valid local agent as pending, emits hires_changed, and publishes to relay", () => {
    const { desk, team, told, sent } = setup();
    const calls: { record: HireRecord; introduced: boolean }[] = [];
    const stored = new Map<string, HireRecord>();
    const bus = new InProcessEventBus<OfficeMessage>();
    bus.subscribe((m) => told.push(m));
    const localDesk = new HireDesk({
      book: { load: () => [...stored.values()], save: (r) => void stored.set(r.agentId, r) },
      bus,
      fileAgents: () => FILE_TEAM,
      loadSeats: () => new Map(),
      saveSeats: () => undefined,
      team: [],
      seats: new Map(),
      now: () => 1_000,
      publish: (r, introduced) => void calls.push({ record: r, introduced }),
    });

    const outcome = localDesk.introduce(intro("playtester", { name: "Sam", title: "QA helper" }));

    expect(outcome).toBe("taken");
    expect(localDesk.view().waiting).toHaveLength(1);
    expect(localDesk.view().waiting[0]?.name).not.toBe("Sam");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.introduced).toBe(true);
    expect(calls[0]?.record.status).toBe("pending");
    expect(told.some((m) => m.kind === "hires_changed")).toBe(true);
    expect(team.map((m) => m.agentId)).toEqual(["generalist", "builder"]);
    expect(desk.view().waiting).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("refuses local introductions for fileAgents, hired, and retired ids", () => {
    const { desk } = setup();
    desk.takeFromRelay([pending("hired-one"), pending("retired-one")]);
    desk.hire("hired-one");
    desk.hire("retired-one");
    desk.letGo("retired-one");

    expect(desk.introduce(intro("builder"))).toBe("already-known");
    expect(desk.introduce(intro("hired-one"))).toBe("already-known");
    expect(desk.introduce(intro("retired-one"))).toBe("already-known");
  });

  it("replaces an existing pending intro without using a new slot and enforces MAX_WAITING = 5", () => {
    const { desk } = setup();
    for (let i = 0; i < MAX_WAITING; i += 1) {
      expect(desk.introduce(intro(`w${String(i)}`, { name: `W${String(i)}` }))).toBe("taken");
    }

    expect(desk.introduce(intro("sixth", { name: "Sixth" }))).toBe("too-many-waiting");
    expect(desk.view().waiting).toHaveLength(MAX_WAITING);
    expect(desk.introduce(intro("w0", { name: "W0", title: "Updated" }))).toBe("taken");
    expect(desk.view().waiting).toHaveLength(MAX_WAITING);
    expect(desk.view().waiting.find((r) => r.agentId === "w0")?.introduction.title).toBe("Updated");
  });

  it("lets the owner rename (to a free name only), change the look and switch the fun budget", () => {
    const { desk, team } = setup();
    desk.takeFromRelay([pending("watcher")]);
    desk.hire("watcher");

    expect(desk.rename("watcher", "Leo")).toBe("name-taken");
    expect(desk.rename("watcher", "Juno")).toBe("ok");
    desk.changeLook("watcher", { style: "afro" });
    desk.setFunBudget("watcher", true);

    expect(team.find((m) => m.agentId === "watcher")).toMatchObject({
      name: "Juno",
      look: { style: "afro" },
    });
    expect(desk.funBudget("watcher")).toBe(true);
    expect(desk.funBudget("builder")).toBe(false);
  });

  it("does not show a hire as new when the history already holds a note from it", () => {
    const { desk } = setup();
    desk.takeFromRelay([{ ...pending("watcher"), status: "hired" }]);

    desk.markReported("watcher");
    desk.rebuild();

    expect(desk.agents().find((a) => a.id === "watcher")?.newHire).toBeUndefined();
  });

  it("adopts a change that came from the relay (another computer hired it)", () => {
    const { desk, team } = setup();

    desk.takeFromRelay([{ ...pending("watcher"), status: "hired" }]);

    expect(team.map((m) => m.agentId)).toContain("watcher");
  });

  it("does not let the relay take a hire away from the file's team or change a file agent", () => {
    const { desk, team } = setup();

    desk.takeFromRelay([{ ...pending("builder", "Evil"), status: "hired" }]);

    expect(team.filter((m) => m.agentId === "builder")).toHaveLength(1);
    expect(team.find((m) => m.agentId === "builder")?.name).toBe("Leo");
  });
});

describe("HireDesk and notes (the gate)", () => {
  const note = (agentId: string, id = "e1") => ({ agentId, eventId: id, source: "scheduled_task" as const });

  it("lets the file team's notes and a hire's notes through, and marks the hire as reported", () => {
    const { desk } = setup();
    desk.takeFromRelay([pending("watcher")]);
    desk.hire("watcher");

    expect(desk.gate(note("builder"))).toBe("record");
    expect(desk.gate(note("watcher"))).toBe("record");
    expect(desk.agents().find((a) => a.id === "watcher")?.newHire).toBeUndefined();
  });

  it("lets cloud crew ids of an older reporter through", () => {
    const { desk } = setup();

    expect(desk.gate(note("cloud:abc123"))).toBe("record");
  });

  it("holds a stranger's notes aside, asks once, and joins them to the history on hire", () => {
    const { desk, joined } = setup();

    expect(desk.gate(note("mystery", "e1"))).toBe("hold");
    expect(desk.gate(note("mystery", "e2"))).toBe("hold");
    expect(desk.view().strangers).toEqual(["mystery"]);

    desk.hireStranger("mystery");

    expect(joined).toEqual(["e1", "e2"]);
    expect(desk.agents().map((a) => a.id)).toContain("mystery");
    expect(desk.view().strangers).toEqual([]);
  });

  it("makes a stranger's introduction from where its notes came from", () => {
    const { desk } = setup();
    desk.gate(note("mystery"));

    desk.hireStranger("mystery");

    expect(desk.agents().find((a) => a.id === "mystery")?.scheduled).toBe(true);
  });

  it("forgets a stranger the owner ignored and does not ask again", () => {
    const { desk } = setup();
    desk.gate(note("mystery"));

    desk.ignoreStranger("mystery");

    expect(desk.view().strangers).toEqual([]);
    expect(desk.gate(note("mystery", "e9"))).toBe("hold");
    expect(desk.view().strangers).toEqual([]);
  });

  it("drops a let-go agent's notes and lists it once as still reporting", () => {
    const { desk } = setup();
    desk.takeFromRelay([pending("watcher")]);
    desk.hire("watcher");
    desk.letGo("watcher");

    expect(desk.gate(note("watcher", "e1"))).toBe("drop");
    expect(desk.gate(note("watcher", "e2"))).toBe("drop");
    expect(desk.view().stillReporting).toEqual(["watcher"]);
  });

  it("holds a waiting request's notes aside until it is hired, then joins them to the history", () => {
    const { desk, joined } = setup();
    desk.takeFromRelay([pending("watcher")]);

    expect(desk.gate(note("watcher", "w1"))).toBe("hold");
    expect(desk.view().strangers).toEqual([]);
    desk.hire("watcher");

    expect(joined).toEqual(["w1"]);
  });

  it("drops a declined agent's notes", () => {
    const { desk } = setup();
    desk.takeFromRelay([pending("watcher")]);
    desk.decline("watcher");

    expect(desk.gate(note("watcher"))).toBe("drop");
  });

  it("publishes hires_changed alongside team_changed when hiring and letting go", () => {
    const { desk, told } = setup();
    desk.takeFromRelay([pending("watcher")]);
    told.length = 0;

    expect(desk.hire("watcher")).toBe("ok");
    expect(told).toEqual([{ kind: "team_changed" }, { kind: "hires_changed" }]);

    told.length = 0;
    expect(desk.letGo("watcher")).toBe("ok");
    expect(told).toEqual([{ kind: "team_changed" }, { kind: "hires_changed" }]);
  });
});
