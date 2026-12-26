import type { SeatPerson } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { DeskPlanner } from "./desk-planner.ts";
import { SqliteDeskBook } from "./sqlite-desk-book.ts";

const person = (id: string, over: Partial<SeatPerson> = {}): SeatPerson => ({
  id,
  role: id,
  kind: "regular",
  needsYou: false,
  lastActive: 0,
  ...over,
});
const REGULARS = [
  "generalist",
  "inbox-manager",
  "spec-writer",
  "ux-designer",
  "builder",
  "reviewer",
  "qa-tester",
  "release-keeper",
];
const regulars = REGULARS.map((id) => person(id));
const hire = (id: string): SeatPerson => person(id, { kind: "hire", role: "generalist" });
const extra = (id: string, role = "builder"): SeatPerson => person(id, { kind: "extra", role });

describe("DeskPlanner", () => {
  it("seats everyone in one pass and builds nothing for today's office", () => {
    const planner = new DeskPlanner(SqliteDeskBook.open(":memory:"), () => 1000);
    const plan = planner.plan(regulars);
    expect(plan.desks.get("builder")).toBe("home:4");
    expect(plan.built).toEqual([]);
  });

  it("builds the hires block and a role's pod when they are first needed, and keeps them after people leave", () => {
    const planner = new DeskPlanner(SqliteDeskBook.open(":memory:"), () => 1000);
    const busy = [...regulars, hire("hire-a"), extra("nova"), extra("nova-2"), extra("nova-3")];
    expect(planner.plan(busy).built).toEqual(["hires:0", "street:builder", "pod:builder:0"]);
    expect(planner.plan(regulars).built).toEqual(["hires:0", "street:builder", "pod:builder:0"]);
  });

  it("remembers desks across a restart: nobody moves", () => {
    const book = SqliteDeskBook.open(":memory:");
    const people = [...regulars, hire("hire-a"), hire("hire-b")];
    const first = new DeskPlanner(book, () => 1).plan(people);
    const second = new DeskPlanner(book, () => 2).plan([...people].reverse());
    expect(Object.fromEntries(second.desks)).toEqual(Object.fromEntries(first.desks));
  });

  it("keeps a hire's desk when another hire is let go", () => {
    const planner = new DeskPlanner(SqliteDeskBook.open(":memory:"), () => 1);
    const before = planner.plan([...regulars, hire("hire-a"), hire("hire-b")]);
    const after = planner.plan([...regulars, hire("hire-b")]);
    expect(after.desks.get("hire-b")).toBe(before.desks.get("hire-b"));
  });

  it("keeps the desk of a hire who is missing for a moment (the relay has not answered yet)", () => {
    const planner = new DeskPlanner(SqliteDeskBook.open(":memory:"), () => 1);
    const first = planner.plan([...regulars, hire("hire-a"), hire("hire-b")]);
    planner.plan(regulars);
    const back = planner.plan([...regulars, hire("hire-b"), hire("hire-a")]);
    expect(back.desks.get("hire-a")).toBe(first.desks.get("hire-a"));
    expect(back.desks.get("hire-b")).toBe(first.desks.get("hire-b"));
  });

  it("moves the old numbered seats once, into the new desks", () => {
    // The book reads the old numbered seats from the same file; here it is handed them directly.
    const book = SqliteDeskBook.open(":memory:");
    book.loadOldSeats = () =>
      new Map([
        ["builder", 4],
        ["hire-a", 9],
        ["hire-b", 14],
      ]);
    const plan = new DeskPlanner(book, () => 1).plan([...regulars, hire("hire-a"), hire("hire-b")]);
    expect(plan.desks.get("builder")).toBe("home:4");
    expect(plan.desks.get("hire-a")).toBe("hires:0:1");
    expect(plan.desks.get("hire-b")).toBe("hires:0:4");
  });

  it("stamps new places in the order they were added, so the order survives a reload", () => {
    const book = SqliteDeskBook.open(":memory:");
    new DeskPlanner(book, () => 5).plan([...regulars, hire("a"), extra("n1"), extra("n2"), extra("n3")]);
    const stamps = book.loadBuilt().map((entry) => entry.id);
    expect(stamps).toEqual(["hires:0", "street:builder", "pod:builder:0"]);
    expect(new DeskPlanner(book, () => 99).plan(regulars).built).toEqual(stamps);
  });

  it("does not write when nothing changed", () => {
    const book = SqliteDeskBook.open(":memory:");
    let writes = 0;
    const save = book.saveDesks.bind(book);
    book.saveDesks = (desks) => {
      writes += 1;
      save(desks);
    };
    const planner = new DeskPlanner(book, () => 1);
    planner.plan(regulars);
    planner.plan(regulars);
    expect(writes).toBe(1);
  });

  it("holds the desk of a hire who is missing, so a newcomer never takes it", () => {
    const planner = new DeskPlanner(SqliteDeskBook.open(":memory:"), () => 1);
    const first = planner.plan([...regulars, hire("hire-a"), hire("hire-b")]);
    // hire-a is missing (the relay has not answered) and a new hire arrives.
    const during = planner.plan([...regulars, hire("hire-b"), hire("hire-c")]);
    expect(during.desks.get("hire-c")).not.toBe(first.desks.get("hire-a"));
    const back = planner.plan([...regulars, hire("hire-a"), hire("hire-b"), hire("hire-c")]);
    expect(back.desks.get("hire-a")).toBe(first.desks.get("hire-a"));
    expect(back.desks.get("hire-c")).toBe(during.desks.get("hire-c"));
  });

  it("keeps the built order after a restart when places are added in the same millisecond or the clock goes back", () => {
    const book = SqliteDeskBook.open(":memory:");
    let now = 5000;
    const planner = new DeskPlanner(book, () => now);
    planner.plan([...regulars, hire("a")]);
    planner.plan([...regulars, hire("a"), extra("n1"), extra("n2"), extra("n3")]);
    now = 100; // the clock moved back
    const planned = planner.plan([
      ...regulars,
      hire("a"),
      extra("n1"),
      extra("n2"),
      extra("n3"),
      extra("r1", "reviewer"),
      extra("r2", "reviewer"),
      extra("r3", "reviewer"),
    ]);
    const reloaded = new DeskPlanner(book, () => 9999).plan(regulars);
    expect(reloaded.built).toEqual(planned.built);
    const stamps = book.loadBuilt().map((entry) => entry.stamp);
    expect(new Set(stamps).size).toBe(stamps.length);
  });
});
