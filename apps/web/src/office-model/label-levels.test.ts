import { describe, expect, it } from "vitest";
import {
  chipsFor,
  holdLevel,
  levelForCount,
  tagPlan,
  type LevelHold,
  type TagPerson,
} from "./label-levels.ts";

const person = (id: string, over: Partial<TagPerson> = {}): TagPerson => ({
  id,
  place: "pod:builder:0",
  placeName: "Builder pod 1",
  group: "Builders",
  needsYou: false,
  picked: false,
  ...over,
});

describe("levelForCount", () => {
  it.each([
    [0, "full"],
    [4, "full"],
    [8, "full"],
    [9, "name"],
    [16, "name"],
    [17, "ring"],
    [40, "ring"],
    [41, "crowd"],
    [200, "crowd"],
  ] as const)("%i people on screen is the %s level", (count, level) => {
    expect(levelForCount(count)).toBe(level);
  });
});

describe("holdLevel: a level changes only after the count stays past the boundary for 2 seconds", () => {
  const start: LevelHold = { level: "full" };

  it("keeps the level for a count held under 2 seconds", () => {
    const first = holdLevel(start, 20, 0);
    expect(first.level).toBe("full");
    expect(holdLevel(first, 20, 1_999).level).toBe("full");
  });

  it("changes the level once the count has stayed for 2 seconds", () => {
    const first = holdLevel(start, 20, 0);
    expect(holdLevel(first, 20, 2_000).level).toBe("ring");
  });

  it("starts the wait again when the count swings back before the time is up", () => {
    const first = holdLevel(start, 20, 0);
    const back = holdLevel(first, 5, 1_500);
    expect(back).toEqual({ level: "full" });
    expect(holdLevel(holdLevel(back, 20, 1_600), 20, 3_000).level).toBe("full");
  });

  it("restarts the wait when the pending level itself changes", () => {
    const toRing = holdLevel(start, 20, 0);
    const toCrowd = holdLevel(toRing, 50, 1_900);
    expect(holdLevel(toCrowd, 50, 2_500).level).toBe("full");
    expect(holdLevel(toCrowd, 50, 3_900).level).toBe("crowd");
  });
});

describe("tagPlan", () => {
  const nine = Array.from({ length: 9 }, (_, i) => person(`p${String(i)}`));

  it("draws full tags at the full level and names only at the name level", () => {
    expect(tagPlan(nine, "full").people.map((p) => p.draw)).toEqual(Array(9).fill("full"));
    expect(tagPlan(nine, "name").people.map((p) => p.draw)).toEqual(Array(9).fill("name"));
  });

  it("draws a ring and no words at the ring level, and nothing at the crowd level", () => {
    expect(new Set(tagPlan(nine, "ring").people.map((p) => p.draw))).toEqual(new Set(["ring"]));
    expect(new Set(tagPlan(nine, "crowd").people.map((p) => p.draw))).toEqual(new Set(["none"]));
  });

  it("always draws a full tag for people who need the owner and for the picked teammate", () => {
    const people = [person("a", { needsYou: true }), person("b", { picked: true }), person("c")];
    for (const level of ["full", "name", "ring", "crowd"] as const) {
      const draws = Object.fromEntries(tagPlan(people, level).people.map((p) => [p.id, p.draw]));
      expect(draws["a"]).toBe("full");
      expect(draws["b"]).toBe("full");
    }
  });

  it("shows a project only when it differs from the people around, and a lone different tag shows it", () => {
    const people = [
      person("a", { project: "office" }),
      person("b", { project: "office" }),
      person("c", { project: "office" }),
      person("d", { project: "next-game" }),
    ];
    const shown = Object.fromEntries(tagPlan(people, "full").people.map((p) => [p.id, p.showProject]));
    expect(shown).toEqual({ a: false, b: false, c: false, d: true });
  });

  it("shows every project when no value holds the majority", () => {
    const people = [
      person("a", { project: "office" }),
      person("b", { project: "office" }),
      person("c", { project: "next-game" }),
      person("d", { project: "next-game" }),
    ];
    expect(tagPlan(people, "full").people.every((p) => p.showProject)).toBe(true);
  });

  it("does the same for cloud text, and shows nothing for a person with no value", () => {
    const people = [
      person("a", { cloud: "Cloud" }),
      person("b", { cloud: "Cloud" }),
      person("c"),
      person("d", { cloud: "On my computer" }),
    ];
    const shown = Object.fromEntries(tagPlan(people, "full").people.map((p) => [p.id, p.showCloud]));
    expect(shown).toEqual({ a: false, b: false, c: false, d: true });
  });

  it("is the same whatever order the people come in", () => {
    const people = [
      person("a", { project: "x" }),
      person("b", { project: "x" }),
      person("c", { project: "y" }),
    ];
    const forward = tagPlan(people, "full").people.map((p) => [p.id, p.showProject] as const);
    const backward = tagPlan([...people].reverse(), "full").people.map((p) => [p.id, p.showProject] as const);
    expect(new Map(backward)).toEqual(new Map(forward));
  });
});

describe("chipsFor: crowd chips count each group in each place", () => {
  it("counts a group in a place and appears only for two or more", () => {
    const people = [
      person("a"),
      person("b"),
      person("c", { place: "pod:reviewer:0", placeName: "Reviewer pod 1", group: "Reviewers" }),
    ];
    expect(chipsFor(people)).toEqual([
      {
        place: "pod:builder:0",
        group: "Builders",
        count: 2,
        words: "Builders 2",
        accessibleName: "2 Builders in Builder pod 1",
      },
    ]);
  });

  it("counts the hires of one block together", () => {
    const hires = Array.from({ length: 12 }, (_, i) =>
      person(`h${String(i)}`, { place: "hires:0", placeName: "Hires block 1", group: "Hires" }),
    );
    expect(chipsFor(hires).map((chip) => chip.words)).toEqual(["Hires 12"]);
  });

  it("keeps the same group in two places as two chips", () => {
    const people = [
      person("a"),
      person("b"),
      person("c", { place: "pod:builder:1", placeName: "Builder pod 2" }),
      person("d", { place: "pod:builder:1", placeName: "Builder pod 2" }),
    ];
    expect(chipsFor(people).map((chip) => chip.place)).toEqual(["pod:builder:0", "pod:builder:1"]);
  });
});

describe("tagPlan chips", () => {
  const crowd = Array.from({ length: 3 }, (_, i) => person(`p${String(i)}`));

  it("hands out chips only at the ring and crowd levels", () => {
    expect(tagPlan(crowd, "full").chips).toEqual([]);
    expect(tagPlan(crowd, "name").chips).toEqual([]);
    expect(tagPlan(crowd, "ring").chips).toHaveLength(1);
    expect(tagPlan(crowd, "crowd").chips).toHaveLength(1);
  });

  it("at the crowd level only chips and the always-full tags are drawn, and zooming in brings the rings back", () => {
    const people = [...crowd, person("n", { needsYou: true })];
    const crowded = tagPlan(people, "crowd");
    expect(crowded.people.filter((p) => p.draw !== "none").map((p) => p.id)).toEqual(["n"]);
    const closer = tagPlan(people, levelForCount(40));
    expect(closer.people.filter((p) => p.draw === "ring")).toHaveLength(3);
  });
});
