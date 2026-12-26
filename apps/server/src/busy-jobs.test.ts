import { describe, expect, it } from "vitest";
import { BusyJobs } from "./busy-jobs.ts";

function jobs(slowMs = 2_000) {
  let t = 0;
  const lines: string[] = [];
  const j = new BusyJobs({ now: () => t, log: (line) => lines.push(line), slowMs });
  return { j, lines, spend: (ms: number) => (t += ms), at: () => t };
}

describe("BusyJobs", () => {
  it("returns what the job returns and says nothing about a quick one", () => {
    const { j, lines, spend } = jobs();
    expect(
      j.run("quick job", () => {
        spend(10);
        return 7;
      }),
    ).toBe(7);
    expect(lines).toEqual([]);
    expect(j.blame(0)).toBeUndefined();
  });

  it("names a slow job in the terminal with how long it held the office", () => {
    const { j, lines, spend } = jobs();
    j.run("relay notes page", () => spend(48_000));
    expect(lines).toEqual(["The office was busy for 48 s with: relay notes page."]);
  });

  it("still names the job when it throws, and lets the error through", () => {
    const { j, lines, spend } = jobs();
    expect(() =>
      j.run("tick", () => {
        spend(5_000);
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(lines).toHaveLength(1);
  });

  it("blames the slowest job that finished since a moment, and only those", () => {
    const { j, spend, at } = jobs();
    j.run("old", () => spend(9_000));
    const since = at();
    j.run("small", () => spend(3_000));
    j.run("big", () => spend(6_000));
    expect(j.blame(since)).toBe("big (6 s)");
    expect(j.blame(at())).toBeUndefined();
  });

  it("keeps only a short list of slow jobs", () => {
    const { j, spend } = jobs();
    for (let i = 0; i < 100; i += 1) j.run(`job ${String(i)}`, () => spend(3_000));
    expect(j.blame(0)).toBeDefined();
  });

  it("never lets a failing log stop the job", () => {
    const j = new BusyJobs({
      now: (() => {
        let t = 0;
        return () => (t += 5_000);
      })(),
      log: () => {
        throw new Error("x");
      },
    });
    expect(j.run("job", () => 1)).toBe(1);
  });
});
