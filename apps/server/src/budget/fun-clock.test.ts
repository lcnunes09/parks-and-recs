import type { AgentEvent, DayCount, EventType } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { FunClock, type SaidByOffice } from "./fun-clock.ts";
import { MemorySpendLedger } from "./spend-ledger.ts";

let n = 0;
function note(type: EventType, agentId: string, when: Date): AgentEvent {
  n += 1;
  return {
    eventId: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    agentId,
    sessionId: `s-${agentId}`,
    project: "parks-and-recs",
    type,
    occurredAt: when.toISOString(),
    source: "claude_code_hook",
  };
}
const turns = (agentId: string, count: number, day: Date) =>
  Array.from({ length: count }, (_, i) => note("reply_ready", agentId, new Date(day.getTime() + i * 60_000)));

// Saturday 5 December 2026 and Monday 7 December 2026, on this computer's clock.
const SATURDAY = (hour: number) => new Date(2026, 11, 5, hour, 0);
const MONDAY = (hour: number) => new Date(2026, 11, 7, hour, 0);

/** `count` working turns of `minutes` each (a request, a tool, a reply), one after another from `day`. */
function work(agentId: string, count: number, day: Date, minutes = 20): AgentEvent[] {
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(day.getTime() + i * 60 * 60_000);
    return [
      note("prompt_received", agentId, start),
      { ...note("tool_started", agentId, new Date(start.getTime() + 60_000)), tool: "Edit" },
      note("reply_ready", agentId, new Date(start.getTime() + minutes * 60_000)),
    ];
  }).flat();
}

function clock(
  now: Date,
  events: AgentEvent[],
  options: { reflection?: string | undefined; tokens?: Map<string, number> } = {},
) {
  const ledger = new MemorySpendLedger();
  const said: SaidByOffice[] = [];
  const reflection = vi.fn((_agent: string, _day: DayCount) =>
    Promise.resolve("reflection" in options ? options.reflection : "A good day."),
  );
  const speech = vi.fn(() => Promise.resolve("Thank you, team!"));
  let time = now.getTime();
  const fun = new FunClock({
    desk: { reflection, speech },
    ledger,
    events: () => events,
    roster: ["builder", "reviewer", "release-keeper"],
    now: () => time,
    say: (line) => said.push(line),
    ...(options.tokens !== undefined ? { weekTokens: () => options.tokens as Map<string, number> } : {}),
  });
  return { fun, ledger, said, reflection, speech, set: (d: Date) => (time = d.getTime()) };
}

describe("FunClock evening thoughts", () => {
  it("writes one thought for each agent that finished a turn today, from 18:00", async () => {
    const events = [...turns("builder", 3, SATURDAY(9)), ...turns("reviewer", 1, SATURDAY(10))];
    const c = clock(SATURDAY(17), events);

    await c.fun.tick();
    expect(c.reflection).not.toHaveBeenCalled();

    c.set(SATURDAY(18));
    await c.fun.tick();
    await c.fun.tick();
    expect(c.reflection).toHaveBeenCalledTimes(2);
    expect(c.reflection.mock.calls[0]?.[1]).toMatchObject({ turns: 3 });
    expect(c.said).toEqual([
      { from: "builder", text: "A good day.", kind: "growth" },
      { from: "reviewer", text: "A good day.", kind: "growth" },
    ]);
    expect(c.ledger.thoughts().get("builder")).toEqual({ day: "2026-12-05", text: "A good day." });
  });

  it("A quiet agent: Rosa, with no finished turn today, writes nothing and costs nothing", async () => {
    const c = clock(SATURDAY(19), [note("prompt_received", "release-keeper", SATURDAY(9))]);
    await c.fun.tick();
    expect(c.reflection).not.toHaveBeenCalled();
  });

  it("does not write again after a restart the same evening", async () => {
    const events = turns("builder", 1, SATURDAY(9));
    const first = clock(SATURDAY(18), events);
    await first.fun.tick();

    const again = new FunClock({
      desk: { reflection: first.reflection, speech: first.speech },
      ledger: first.ledger,
      events: () => events,
      roster: ["builder"],
      now: () => SATURDAY(20).getTime(),
      say: () => undefined,
    });
    await again.tick();
    expect(first.reflection).toHaveBeenCalledTimes(1);
  });

  it("says nothing when the growth pool has no room, and tries once a day only", async () => {
    const c = clock(SATURDAY(18), turns("builder", 1, SATURDAY(9)), { reflection: undefined });
    await c.fun.tick();
    await c.fun.tick();
    expect(c.said).toEqual([]);
    expect(c.reflection).toHaveBeenCalledTimes(1);
  });
});

describe("FunClock Agent of the Week", () => {
  const TUESDAY = (hour: number) => new Date(2026, 11, 1, hour);
  const WEDNESDAY = (hour: number) => new Date(2026, 11, 2, hour);

  it("Picking the star: on Monday, the teammate who really worked most gets the star and says thank you", async () => {
    const events = [...work("builder", 12, TUESDAY(8)), ...work("reviewer", 10, WEDNESDAY(8))];
    const c = clock(MONDAY(8), events);

    await c.fun.tick();
    await c.fun.tick();

    expect(c.ledger.starOf("2026-12-07")).toBe("builder");
    expect(c.speech).toHaveBeenCalledTimes(1);
    expect(c.speech).toHaveBeenCalledWith("builder", { workingTurns: 12, days: 1, minutesWorked: 240 });
    expect(c.said).toEqual([{ from: "builder", text: "Thank you, team!", kind: "star" }]);
    expect(c.fun.star()).toEqual({ agent: "builder", since: "2026-12-07" });
  });

  it("Everything was on one teammate: no star, one calm line, no model call, and no repeat after a restart", async () => {
    const c = clock(MONDAY(8), [...work("builder", 30, TUESDAY(8)), ...work("reviewer", 5, WEDNESDAY(8))]);
    await c.fun.tick();
    await c.fun.tick();

    expect(c.ledger.starOf("2026-12-07")).toBeNull();
    expect(c.fun.star()).toBeUndefined();
    expect(c.speech).not.toHaveBeenCalled();
    expect(c.said).toEqual([
      { from: "Office", text: "No Agent of the Week: one teammate did nearly all the work.", kind: "notice" },
    ]);
  });

  it("Too few teammates worked: no star and says so", async () => {
    const c = clock(MONDAY(8), [...work("builder", 12, TUESDAY(8)), ...work("reviewer", 2, WEDNESDAY(8))]);
    await c.fun.tick();
    expect(c.ledger.starOf("2026-12-07")).toBeNull();
    expect(c.said).toEqual([
      {
        from: "Office",
        text: "No Agent of the Week: fewer than two teammates had a full week of work.",
        kind: "notice",
      },
    ]);
  });

  it("picks nobody after an empty week, quietly, and does not pick again", async () => {
    const c = clock(MONDAY(8), []);
    await c.fun.tick();
    await c.fun.tick();
    expect(c.ledger.starOf("2026-12-07")).toBeNull();
    expect(c.fun.star()).toBeUndefined();
    expect(c.speech).not.toHaveBeenCalled();
    expect(c.said).toEqual([]);
  });

  it("uses last week's work tokens when the office knows them, and shows the contest it used", async () => {
    const events = [...work("builder", 10, TUESDAY(8)), ...work("reviewer", 10, WEDNESDAY(8))];
    const c = clock(MONDAY(8), events, {
      tokens: new Map([
        ["reviewer", 9_000_000],
        ["builder", 1_000_000],
      ]),
    });
    await c.fun.tick();
    expect(c.ledger.starOf("2026-12-07")).toBe("reviewer");
    const contest = c.fun.contest();
    expect(contest.winner).toBe("reviewer");
    expect(contest.tokensKnown).toBe(true);
    expect(contest.rows.map((r) => r.agentId)).toEqual(["reviewer", "builder"]);
  });
});
