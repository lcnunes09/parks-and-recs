import { describe, expect, it } from "vitest";
import type { AgentEvent, ModelUsage } from "../events/index.ts";
import { mondayOf, totalOf, WorkTally } from "./work-tally.ts";

const SONNET = "claude-sonnet-5-5";
const n = (input: number): ModelUsage => ({ input, cacheWrite: 0, cacheRead: 0, output: 0 });

let id = 0;
function note(
  at: string,
  models: Record<string, ModelUsage>,
  extra: Partial<AgentEvent> & { part?: string } = {},
): AgentEvent {
  const { part = "main", ...rest } = extra;
  id += 1;
  return {
    eventId: `e${String(id)}`,
    agentId: "builder",
    sessionId: "s1",
    project: "website",
    type: "reply_ready",
    occurredAt: at,
    source: "claude_code_hook",
    usage: { part, models },
    ...rest,
  };
}

/** Days on this computer's clock: the tests run with TZ=UTC-free strings by giving times in local form. */
const local = (day: string, time: string) => new Date(`${day}T${time}`).toISOString();
const view = (tally: WorkTally, today: string) => tally.view(today);

describe("WorkTally (spec: Work tokens per agent, per day)", () => {
  it("counts the difference between a session's totals, not each total (Counting a turn)", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-07", "10:00:00"), { [SONNET]: n(10_000) }));
    tally.add(note(local("2026-12-07", "11:00:00"), { [SONNET]: n(25_000) }));
    expect(view(tally, "2026-12-07").agents.builder?.today).toBe(25_000);
  });

  it("splits a session across midnight by when each total arrived (A session that crosses midnight)", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-06", "23:50:00"), { [SONNET]: n(10_000) }));
    tally.add(note(local("2026-12-07", "00:10:00"), { [SONNET]: n(14_000) }));
    const v = view(tally, "2026-12-07");
    expect(v.agents.builder?.today).toBe(4_000);
    expect(v.days.find((d) => d.day === "2026-12-06")?.work).toBe(10_000);
  });

  it("adds up the week from Monday (This week)", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-06", "12:00:00"), { [SONNET]: n(99_000) }, { sessionId: "sunday" }));
    tally.add(note(local("2026-12-07", "12:00:00"), { [SONNET]: n(30_000) }, { sessionId: "monday" }));
    tally.add(note(local("2026-12-09", "12:00:00"), { [SONNET]: n(20_000) }, { sessionId: "wednesday" }));
    const v = view(tally, "2026-12-09");
    expect(v.agents.builder?.week).toBe(50_000);
    expect(v.agents.builder?.today).toBe(20_000);
  });

  it("does not count a repeated note twice (The office restarts)", () => {
    const tally = new WorkTally();
    const same = note(local("2026-12-07", "10:00:00"), { [SONNET]: n(25_000) });
    tally.add(same);
    tally.add({ ...same, eventId: "again" });
    expect(view(tally, "2026-12-07").agents.builder?.today).toBe(25_000);
  });

  it("keeps sessions, helpers and models apart", () => {
    const tally = new WorkTally();
    const at = local("2026-12-07", "10:00:00");
    tally.add(note(at, { [SONNET]: n(100), "claude-haiku-5-5": n(50) }));
    tally.add(note(at, { [SONNET]: n(100) }, { sessionId: "s2" }));
    tally.add(
      note(at, { "claude-haiku-5-5": n(7) }, { type: "subagent_finished", part: "h1", helper: "reviewer" }),
    );
    const v = view(tally, "2026-12-07");
    expect(v.agents.builder?.today).toBe(250);
    expect(v.agents.builder?.models).toEqual([
      { model: SONNET, today: 200 },
      { model: "claude-haiku-5-5", today: 50 },
    ]);
    expect(v.agents.reviewer?.today).toBe(7);
  });

  it("gives a helper that is not on the roster to the agent who handed off", () => {
    const tally = new WorkTally();
    tally.add(
      note(local("2026-12-07", "10:00:00"), { [SONNET]: n(9) }, { type: "subagent_finished", part: "h1" }),
    );
    expect(view(tally, "2026-12-07").agents.builder?.today).toBe(9);
  });

  it("counts cloud work like any other (Cloud work counts too)", () => {
    const tally = new WorkTally();
    tally.add(
      note(
        local("2026-12-07", "10:00:00"),
        { [SONNET]: n(8_000) },
        { agentId: "generalist", runsIn: "cloud" },
      ),
    );
    expect(view(tally, "2026-12-07").agents.generalist?.today).toBe(8_000);
  });

  it("counts a smaller total in full: it is a new log (never below 0)", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-07", "10:00:00"), { [SONNET]: n(500) }));
    tally.add(note(local("2026-12-07", "10:05:00"), { [SONNET]: n(200) }));
    expect(view(tally, "2026-12-07").agents.builder?.today).toBe(700);
  });

  it("says what today's number is made of", () => {
    const tally = new WorkTally();
    const full = { input: 1, cacheWrite: 2, cacheRead: 3, output: 4 };
    tally.add(note(local("2026-12-07", "10:00:00"), { [SONNET]: full }));
    expect(view(tally, "2026-12-07").agents.builder?.parts).toEqual(full);
    expect(totalOf(full)).toBe(10);
  });

  it("ignores notes without counts", () => {
    const tally = new WorkTally();
    const { usage: _usage, ...plain } = note(local("2026-12-07", "10:00:00"), {});
    tally.add(plain);
    expect(view(tally, "2026-12-07")).toEqual({
      agents: {},
      days: expect.any(Array) as unknown,
      threads: [],
    });
  });

  it("lists the last seven days, oldest first, with 0 for quiet days", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-05", "10:00:00"), { [SONNET]: n(3) }));
    const days = view(tally, "2026-12-07").days;
    expect(days.map((d) => d.day)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
    ]);
    expect(days.map((d) => d.work)).toEqual([0, 0, 0, 0, 3, 0, 0]);
  });

  it("an agent that worked this week but not today shows 0 today and its week", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-07", "10:00:00"), { [SONNET]: n(40) }));
    const v = view(tally, "2026-12-08");
    expect(v.agents.builder).toMatchObject({ today: 0, week: 40, models: [] });
  });
});

describe("mondayOf", () => {
  it.each([
    ["2026-12-07", "2026-12-07"],
    ["2026-12-09", "2026-12-07"],
    ["2026-12-13", "2026-12-07"],
    ["2026-12-14", "2026-12-14"],
    ["2027-01-01", "2026-12-28"],
  ])("the week of %s starts on %s", (day, monday) => {
    expect(mondayOf(day)).toBe(monday);
  });
});

describe("WorkTally.weekTotals (spec: The star is earned by real working)", () => {
  it("adds each agent's work tokens for the Monday-to-Sunday week that starts on that Monday", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-11-23", "09:00:00"), { [SONNET]: n(10_000) }));
    tally.add(
      note(
        local("2026-11-29", "23:00:00"),
        { [SONNET]: n(30_000) },
        { agentId: "reviewer", sessionId: "s2" },
      ),
    );
    tally.add(
      note(local("2026-11-30", "09:00:00"), { [SONNET]: n(99_000) }, { agentId: "builder", sessionId: "s3" }),
    );
    const totals = tally.weekTotals("2026-11-23");
    expect(totals.get("builder")).toBe(10_000);
    expect(totals.get("reviewer")).toBe(30_000);
  });

  it("is empty when no note that week had token counts, and the same after a replay", () => {
    expect(new WorkTally().weekTotals("2026-11-23").size).toBe(0);
    const notes = [
      note(local("2026-11-24", "09:00:00"), { [SONNET]: n(5_000) }),
      note(local("2026-11-24", "10:00:00"), { [SONNET]: n(8_000) }),
    ];
    const first = new WorkTally();
    const again = new WorkTally();
    notes.forEach((e) => {
      first.add(e);
    });
    notes.forEach((e) => {
      again.add(e);
    });
    expect(again.weekTotals("2026-11-23")).toEqual(first.weekTotals("2026-11-23"));
    expect(first.weekTotals("2026-11-23").get("builder")).toBe(8_000);
  });
});

describe("WorkTally threads (spec thread-usage: Threads using the most)", () => {
  const today = "2026-12-09";

  it("adds up each session's tokens for today and this week", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-07", "10:00:00"), { [SONNET]: n(30) }, { sessionId: "a" }));
    tally.add(note(local("2026-12-09", "10:00:00"), { [SONNET]: n(50) }, { sessionId: "a" }));
    tally.add(note(local("2026-12-09", "11:00:00"), { [SONNET]: n(7) }, { sessionId: "b" }));
    const { threads } = view(tally, today);
    expect(threads.find((t) => t.sessionId === "a")).toMatchObject({ today: 20, week: 50 });
    expect(threads.find((t) => t.sessionId === "b")).toMatchObject({ today: 7, week: 7 });
  });

  it("counts a helper's tokens for its thread, not for the helper (Helpers count for their thread)", () => {
    const tally = new WorkTally();
    const at = local("2026-12-09", "10:00:00");
    tally.add(note(at, { [SONNET]: n(80) }, { sessionId: "a" }));
    tally.add(
      note(
        at,
        { [SONNET]: n(20) },
        { sessionId: "a", type: "subagent_finished", part: "h1", helper: "reviewer" },
      ),
    );
    expect(view(tally, today).threads).toEqual([
      expect.objectContaining({ sessionId: "a", today: 100, week: 100 }),
    ]);
  });

  it("counts a repeated note once", () => {
    const tally = new WorkTally();
    const same = note(local("2026-12-09", "10:00:00"), { [SONNET]: n(25) });
    tally.add(same);
    tally.add({ ...same, eventId: "again" });
    expect(view(tally, today).threads[0]).toMatchObject({ today: 25 });
  });

  it("keeps the latest title and agent, and leaves the title out when there never was one", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-09", "10:00:00"), { [SONNET]: n(1) }, { sessionId: "a", agentId: "sam" }));
    expect(view(tally, today).threads[0]).not.toHaveProperty("title");
    tally.add(
      note(
        local("2026-12-09", "10:05:00"),
        { [SONNET]: n(2) },
        { sessionId: "a", agentId: "leo", sessionName: "Show tool effects" },
      ),
    );
    tally.add(note(local("2026-12-09", "10:10:00"), { [SONNET]: n(3) }, { sessionId: "a", agentId: "leo" }));
    expect(view(tally, today).threads[0]).toMatchObject({ title: "Show tool effects", agentId: "leo" });
  });

  it("lists the biggest week first and leaves out threads quiet this week", () => {
    const tally = new WorkTally();
    tally.add(note(local("2026-12-09", "10:00:00"), { [SONNET]: n(5) }, { sessionId: "small" }));
    tally.add(note(local("2026-12-09", "10:00:00"), { [SONNET]: n(90) }, { sessionId: "big" }));
    tally.add(note(local("2026-12-01", "10:00:00"), { [SONNET]: n(999) }, { sessionId: "last-week" }));
    expect(view(tally, today).threads.map((t) => t.sessionId)).toEqual(["big", "small"]);
  });
});
