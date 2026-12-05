import { describe, expect, it } from "vitest";
import { dayPart, EXCHANGES } from "./exchanges.ts";
import { MOODS } from "./mood.ts";
import { SPOTS } from "./spots.ts";

describe("exchanges", () => {
  it("each has 2 to 4 short lines and only the {a} and {b} placeholders", () => {
    for (const { id, lines } of EXCHANGES) {
      expect(lines.length, id).toBeGreaterThanOrEqual(2);
      expect(lines.length, id).toBeLessThanOrEqual(4);
      for (const line of lines) {
        expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(60);
        expect(line.replaceAll("{a}", "").replaceAll("{b}", ""), `${id}: ${line}`).not.toMatch(/[{}]/);
      }
    }
  });

  it("has about 120, each with its own id", () => {
    expect(EXCHANGES.length).toBeGreaterThanOrEqual(110);
    expect(new Set(EXCHANGES.map((e) => e.id)).size).toBe(EXCHANGES.length);
  });

  it("has plenty for every spot, and some for every mood and part of the day", () => {
    for (const spot of SPOTS)
      expect(EXCHANGES.filter((e) => e.when.spot === spot.id).length).toBeGreaterThanOrEqual(10);
    for (const mood of MOODS) expect(EXCHANGES.some((e) => e.when.mood === mood)).toBe(true);
    for (const part of ["morning", "lunch", "afternoon", "evening"] as const)
      expect(EXCHANGES.some((e) => e.when.part === part)).toBe(true);
    expect(EXCHANGES.some((e) => e.when.handoff === true)).toBe(true);
  });

  it("never mentions commands, files or code", () => {
    for (const { lines } of EXCHANGES)
      for (const line of lines) expect(line).not.toMatch(/`|\/|\\|\.(ts|js|md|json)\b|npm|git |sudo/);
  });

  it("names the part of the day", () => {
    expect(dayPart(9 * 60)).toBe("morning");
    expect(dayPart(12 * 60 + 15)).toBe("lunch");
    expect(dayPart(15 * 60)).toBe("afternoon");
    expect(dayPart(18 * 60)).toBe("evening");
  });
});
