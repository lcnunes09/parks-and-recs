import type { AgentDisplayState, TeamMember } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { InProcessEventBus } from "../bus/in-process-event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { DeskPlanner } from "./desk-planner.ts";
import { OfficeDesks, peopleOf } from "./office-desks.ts";
import { SqliteDeskBook } from "./sqlite-desk-book.ts";

const member = (agentId: string, role?: string): TeamMember => ({
  agentId,
  title: agentId,
  kind: "claude-code-subagent",
  desk: [],
  ...(role === undefined ? {} : { role }),
});
const agent = (agentId: string, over: Partial<AgentDisplayState> = {}): AgentDisplayState => ({
  agentId,
  state: "idle",
  ...over,
});
const extraOf = (skill?: string, kind?: string): NonNullable<AgentDisplayState["extra"]> => ({
  name: "Nova",
  look: {},
  desk: [],
  ...(skill === undefined ? {} : { skill }),
  ...(kind === undefined ? {} : { kind }),
});

describe("peopleOf", () => {
  it("tells regulars (the team file) from hires, and adds extras that are not on the team list", () => {
    const people = peopleOf([member("builder"), member("hire-a", "reviewer")], new Set(["builder"]), [
      agent("builder"),
      agent("nova", { extra: extraOf("builder") }),
      agent("rex", { extra: extraOf("builder", "codex") }),
    ]);
    expect(people.map((p) => [p.id, p.kind, p.role])).toEqual([
      ["builder", "regular", "builder"],
      ["hire-a", "hire", "reviewer"],
      ["nova", "extra", "builder"],
      ["rex", "extra", "codex"],
    ]);
  });

  it("marks a blocked teammate as needing you, and uses when they were last heard from", () => {
    const [one] = peopleOf([member("builder")], new Set(["builder"]), [
      agent("builder", { state: "blocked", lastHeardAt: 500 }),
    ]);
    expect(one).toMatchObject({ needsYou: true, lastActive: 500 });
  });

  it("gives a role that is not a safe place name a safe one", () => {
    const [one] = peopleOf([], new Set(), [agent("x", { extra: extraOf("Build Crew!") })]);
    expect(one?.role).toBe("build-crew");
  });
});

describe("OfficeDesks", () => {
  const make = () => {
    const bus = new InProcessEventBus<OfficeMessage>();
    const told: OfficeMessage[] = [];
    bus.subscribe((m) => {
      if (m.kind === "desks_changed") told.push(m);
    });
    const team = [member("builder"), member("reviewer")];
    const desks = new OfficeDesks({
      planner: new DeskPlanner(SqliteDeskBook.open(":memory:"), () => 1),
      bus,
      team: () => team,
      fileIds: () => new Set(["builder", "reviewer"]),
    });
    return { desks, told };
  };

  it("tells windows only when a desk or the built list changed", () => {
    const { desks, told } = make();
    desks.refresh([]);
    desks.refresh([]);
    expect(told).toHaveLength(1);
    desks.refresh([agent("nova", { extra: extraOf("builder") })]);
    expect(told).toHaveLength(2);
  });

  it("describes everyone's desk and the built places, ready to send", () => {
    const { desks } = make();
    desks.refresh([]);
    expect(desks.view()).toEqual({ desks: { builder: "home:4", reviewer: "home:5" }, built: [] });
  });
});
