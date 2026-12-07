import { describe, expect, it } from "vitest";
import { isWorkView, NO_WORK, partsWords, todayWords, workOf, type WorkView } from "./work.ts";

const view: WorkView = {
  agents: {
    builder: {
      today: 1_234_000,
      week: 4_800_000,
      models: [
        { model: "claude-opus-5-5", today: 1_134_000 },
        { model: "claude-sonnet-5-5", today: 100_000 },
      ],
      parts: { input: 49_000, cacheWrite: 111_000, cacheRead: 1_050_000, output: 24_000 },
    },
    "release-keeper": {
      today: 0,
      week: 120_000,
      models: [],
      parts: { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 },
    },
  },
  threads: [
    {
      sessionId: "s1",
      title: "Make the office one place",
      agentId: "builder",
      today: 1_000_000,
      week: 4_000_000,
    },
    { sessionId: "s2", agentId: "release-keeper", today: 0, week: 120_000 },
  ],
  days: [{ day: "2026-12-07", work: 1_234_000 }],
};

describe("work tokens on the page (show-work-tokens)", () => {
  it("accepts the office's figures and refuses anything else", () => {
    expect(isWorkView(view)).toBe(true);
    expect(isWorkView(NO_WORK)).toBe(true);
    expect(isWorkView({ agents: {}, threads: [], days: [{ day: 1, work: 2 }] })).toBe(false);
    expect(isWorkView({ agents: { a: { today: "lots" } }, threads: [], days: [] })).toBe(false);
    expect(
      isWorkView({
        agents: { a: { ...view.agents.builder, models: [{ model: 3 }] } },
        threads: [],
        days: [],
      }),
    ).toBe(false);
    expect(
      isWorkView({ agents: { a: { ...view.agents.builder, parts: { input: 1 } } }, threads: [], days: [] }),
    ).toBe(false);
    expect(isWorkView(null)).toBe(false);
    expect(isWorkView({ agents: [], threads: [], days: [] })).toBe(false);
    expect(isWorkView({ agents: {}, days: [] })).toBe(false);
    expect(
      isWorkView({ agents: {}, threads: [{ sessionId: "s", agentId: "a", today: -1, week: 1 }], days: [] }),
    ).toBe(false);
    expect(
      isWorkView({ agents: {}, threads: [{ sessionId: 3, agentId: "a", today: 1, week: 1 }], days: [] }),
    ).toBe(false);
    expect(
      isWorkView({
        agents: {},
        threads: [{ sessionId: "s", agentId: "a", title: 9, today: 1, week: 1 }],
        days: [],
      }),
    ).toBe(false);
  });

  it("finds one agent's figures", () => {
    expect(workOf(view, "builder")?.today).toBe(1_234_000);
    expect(workOf(view, "nobody")).toBeUndefined();
  });

  it("A busy agent: today in short form; A quiet agent: nothing", () => {
    expect(todayWords(view.agents.builder)).toBe("1.2M");
    expect(todayWords(view.agents["release-keeper"])).toBeUndefined();
    expect(todayWords(undefined)).toBeUndefined();
  });

  it("says what today's number is made of", () => {
    expect(partsWords(view.agents.builder?.parts ?? NO_WORK_PARTS)).toBe(
      "New 49k · Written to cache 111k · Re-read from cache 1.1M · Written by the model 24k",
    );
  });
});

const NO_WORK_PARTS = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
