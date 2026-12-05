import { describe, expect, it } from "vitest";
import { lastWeek, starOfWeek } from "./star.ts";

const at = (day: number, hour = 10) => new Date(2026, 10, day, hour).getTime(); // November 2026
const turns = (agentId: string, n: number, day: number) =>
  Array.from({ length: n }, (_, i) => ({ agentId, at: at(day, 9) + i * 60_000 }));

describe("lastWeek", () => {
  it("is last Monday 00:00 to this Monday 00:00 on this computer's clock", () => {
    // Monday 7 December 2026, 08:00 → 30 November to 7 December.
    const week = lastWeek(new Date(2026, 11, 7, 8, 0));
    expect(week.start).toBe(new Date(2026, 10, 30).getTime());
    expect(week.end).toBe(new Date(2026, 11, 7).getTime());
    // Sunday 6 December 2026 still belongs to the week that started 30 November, so last week is the one before.
    expect(lastWeek(new Date(2026, 11, 6, 23, 59)).start).toBe(new Date(2026, 10, 23).getTime());
  });
});

describe("starOfWeek", () => {
  const week = { start: new Date(2026, 10, 23).getTime(), end: new Date(2026, 10, 30).getTime() };
  const roster = ["builder", "reviewer", "generalist"];

  it("Picking the star: Leo with 41 turns beats Priya with 37", () => {
    const finished = [...turns("builder", 41, 24), ...turns("reviewer", 37, 25)];
    expect(starOfWeek(finished, week, roster)).toBe("builder");
  });

  it("breaks a tie for the agent whose last turn came earliest", () => {
    const finished = [...turns("reviewer", 3, 24), ...turns("builder", 3, 26)];
    expect(starOfWeek(finished, week, roster)).toBe("reviewer");
  });

  it("counts only last week and only agents on the roster; nobody wins an empty week", () => {
    const finished = [
      ...turns("cloud:a1b2", 50, 24),
      ...turns("builder", 9, 30),
      ...turns("reviewer", 1, 22),
    ];
    expect(starOfWeek(finished, week, roster)).toBeUndefined();
  });
});
