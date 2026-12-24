import { describe, expect, it } from "vitest";
import { seededRandom } from "../view/random.ts";
import { growBuilt } from "./layout.ts";
import { migrateSeatBook, seatPeople, type SeatPerson } from "./seat-order.ts";

const regular = (id: string, role = id): SeatPerson => ({
  id,
  role,
  kind: "regular",
  needsYou: false,
  lastActive: 0,
});
const hire = (id: string): SeatPerson => ({ id, role: "hire", kind: "hire", needsYou: false, lastActive: 0 });
const extra = (id: string, role: string, over: Partial<SeatPerson> = {}): SeatPerson => ({
  id,
  role,
  kind: "extra",
  needsYou: false,
  lastActive: 0,
  ...over,
});

const crew = [
  "generalist",
  "inbox-manager",
  "spec-writer",
  "ux-designer",
  "builder",
  "reviewer",
  "qa-tester",
  "release-keeper",
];
const regulars = crew.map((id) => regular(id));

describe("seatPeople: the fixed order", () => {
  it("seats the regular crew at their own desks, in their own rooms", () => {
    const { seats } = seatPeople(regulars, new Map());
    expect(Object.fromEntries(seats)).toEqual({
      generalist: "home:0",
      "inbox-manager": "home:1",
      "spec-writer": "home:2",
      "ux-designer": "home:3",
      builder: "home:4",
      reviewer: "home:5",
      "qa-tester": "home:6",
      "release-keeper": "home:7",
    });
  });

  it("puts hires in the hires wing, the first free desk, one row of four at a time", () => {
    const { seats, demand } = seatPeople([...regulars, hire("h1"), hire("h2")], new Map());
    expect(seats.get("h1")).toBe("hires:0:0");
    expect(seats.get("h2")).toBe("hires:0:1");
    expect(demand.hires).toBe(2);
  });

  it("a hire's desk never moves, after a reload or after another hire is let go; the 13th opens block 2", () => {
    const hires = Array.from({ length: 13 }, (_, i) => hire(`h${String(i).padStart(2, "0")}`));
    const first = seatPeople([...regulars, ...hires], new Map());
    expect(first.seats.get("h12")).toBe("hires:1:0");
    const remembered = new Map([...first.seats].filter(([id]) => id.startsWith("h")));
    const reload = seatPeople([...regulars, ...hires], remembered);
    expect(reload.seats).toEqual(first.seats);
    const withoutH3 = seatPeople([...regulars, ...hires.filter((p) => p.id !== "h03")], remembered);
    for (const person of hires.filter((p) => p.id !== "h03")) {
      expect(withoutH3.seats.get(person.id)).toBe(first.seats.get(person.id));
    }
    const newcomer = seatPeople(
      [...regulars, ...hires.filter((p) => p.id !== "h03"), hire("late")],
      remembered,
    );
    expect(newcomer.seats.get("late")).toBe("hires:0:3");
  });

  it("an extra takes a free hot desk in its role's room first", () => {
    const crewWithoutBuilder = regulars.filter((p) => p.id !== "reviewer");
    const { seats } = seatPeople([...crewWithoutBuilder, extra("b1", "builder")], new Map());
    expect(seats.get("b1")).toBe("home:5");
  });

  it("an extra whose room is full sits in a pod, and the pod is asked for", () => {
    const { seats, demand } = seatPeople([...regulars, extra("b1", "builder")], new Map());
    expect(seats.get("b1")).toBe("pod:builder:0:0");
    expect(demand.podDesks.get("builder")).toBe(1);
  });

  it("nine Builder extras sit in three pods, none left out", () => {
    const nine = Array.from({ length: 9 }, (_, i) => extra(`b${String(i)}`, "builder"));
    const { seats, demand } = seatPeople([...regulars, ...nine], new Map());
    const placed = nine.map((p) => seats.get(p.id));
    expect(new Set(placed).size).toBe(9);
    expect(new Set(placed.map((id) => id?.split(":").slice(0, 3).join(":")))).toEqual(
      new Set(["pod:builder:0", "pod:builder:1", "pod:builder:2"]),
    );
    expect(demand.podDesks.get("builder")).toBe(9);
    expect(growBuilt([], demand)).toEqual([
      "street:builder",
      "pod:builder:0",
      "pod:builder:1",
      "pod:builder:2",
    ]);
  });

  it("a seated extra is not moved when another extra arrives", () => {
    const first = seatPeople([...regulars, extra("b1", "builder"), extra("b2", "builder")], new Map());
    const next = seatPeople(
      [...regulars, extra("a0", "builder"), extra("b1", "builder"), extra("b2", "builder")],
      first.seats,
    );
    expect(next.seats.get("b1")).toBe(first.seats.get("b1"));
    expect(next.seats.get("b2")).toBe(first.seats.get("b2"));
  });

  it("a thread that needs the owner sits in its role's room; the least recent quiet teammate there moves elsewhere", () => {
    const quiet = [
      ...regulars.filter((p) => p.id !== "reviewer" && p.id !== "builder"),
      extra("q-old", "builder", { lastActive: 10 }),
      extra("q-new", "builder", { lastActive: 50 }),
    ];
    const settled = seatPeople(quiet, new Map());
    expect(settled.seats.get("q-old")).toBe("home:4");
    expect(settled.seats.get("q-new")).toBe("home:5");
    const asking = extra("asks", "builder", { needsYou: true, lastActive: 90 });
    const after = seatPeople([...quiet, asking], settled.seats);
    expect(after.seats.get("asks")).toMatch(/^home:[45]$/);
    expect(after.seats.get("q-old")).toBe("pod:builder:0:0");
    expect(after.seats.get("q-new")).toBe("home:5");
    // nobody else moved
    for (const person of regulars.filter((p) => p.id !== "reviewer" && p.id !== "builder")) {
      expect(after.seats.get(person.id)).toBe(settled.seats.get(person.id));
    }
  });

  it("with an empty seat book, regulars keep their own desks even when a needs-you extra of their role arrives", () => {
    const asking = extra("asks", "builder", { needsYou: true, lastActive: 90 });
    const { seats } = seatPeople([...regulars, asking], new Map());
    expect(
      Object.fromEntries(
        [...seats].filter(([id]) => crew.includes(id) && id !== "builder" && id !== "reviewer"),
      ),
    ).toEqual({
      generalist: "home:0",
      "inbox-manager": "home:1",
      "spec-writer": "home:2",
      "ux-designer": "home:3",
      "qa-tester": "home:6",
      "release-keeper": "home:7",
    });
    // The extra takes a Build room desk by the recency rule, and the quiet teammate it replaces sits elsewhere, not in the hires wing.
    expect(seats.get("asks")).toMatch(/^home:[45]$/);
    const moved = seats.get(seats.get("asks") === "home:4" ? "builder" : "reviewer");
    expect(moved).toMatch(/^pod:/);
  });

  it("gives the same seats on two computers whatever order the same notes arrive in", () => {
    const random = seededRandom(7);
    const people = [
      ...regulars,
      ...Array.from({ length: 6 }, (_, i) => hire(`h${String(i)}`)),
      ...Array.from({ length: 14 }, (_, i) =>
        extra(`e${String(i)}`, i % 3 === 0 ? "reviewer" : "builder", {
          needsYou: i % 5 === 0,
          lastActive: i,
        }),
      ),
    ];
    const baseline = seatPeople(people, new Map());
    for (let run = 0; run < 25; run += 1) {
      const shuffled = [...people].sort(() => random() - 0.5);
      expect(seatPeople(shuffled, new Map()).seats).toEqual(baseline.seats);
    }
  });

  it("nobody is ever without a seat, however many people (200), and no two share one", () => {
    const people = [
      ...regulars,
      ...Array.from({ length: 40 }, (_, i) => hire(`h${String(i)}`)),
      ...Array.from({ length: 152 }, (_, i) => extra(`e${String(i)}`, crew[i % crew.length] ?? "builder")),
    ];
    const { seats } = seatPeople(people, new Map());
    expect(seats.size).toBe(people.length);
    expect(new Set(seats.values()).size).toBe(people.length);
  });
});

describe("migrateSeatBook: the old numbered desks, once", () => {
  it("keeps the starting desks and maps new-hires desks 8 to 11 to the first hires row", () => {
    const old = new Map([
      ["builder", 4],
      ["a", 8],
      ["b", 11],
    ]);
    expect(Object.fromEntries(migrateSeatBook(old))).toEqual({
      builder: "home:4",
      a: "hires:0:0",
      b: "hires:0:3",
    });
  });

  it("moves wing desks (12 and up) to the next free hires desk in desk order, leaving the others where they are", () => {
    const old = new Map([
      ["w2", 21],
      ["w1", 12],
      ["x", 9],
    ]);
    const migrated = migrateSeatBook(old);
    expect(migrated.get("x")).toBe("hires:0:1");
    expect(migrated.get("w1")).toBe("hires:0:4");
    expect(migrated.get("w2")).toBe("hires:0:5");
  });

  it("opens a second block when the first is full", () => {
    const old = new Map(Array.from({ length: 14 }, (_, i) => [`w${String(i)}`, 12 + i] as const));
    const migrated = migrateSeatBook(old);
    expect(migrated.get("w7")).toBe("hires:0:11");
    expect(migrated.get("w8")).toBe("hires:1:0");
  });

  it("ignores a desk number that is not a whole number", () => {
    expect(migrateSeatBook(new Map([["odd", -1]])).size).toBe(0);
  });
});
