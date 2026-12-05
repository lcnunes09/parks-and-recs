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

function clock(now: Date, events: AgentEvent[], options: { reflection?: string | undefined } = {}) {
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
  it("Picking the star: on Monday, Leo with 41 turns last week gets the star and says thank you", async () => {
    const events = [
      ...turns("builder", 41, new Date(2026, 11, 1, 9)),
      ...turns("reviewer", 37, new Date(2026, 11, 2, 9)),
    ];
    const c = clock(MONDAY(8), events);

    await c.fun.tick();
    await c.fun.tick();

    expect(c.ledger.starOf("2026-12-07")).toBe("builder");
    expect(c.speech).toHaveBeenCalledTimes(1);
    expect(c.speech).toHaveBeenCalledWith("builder", 41);
    expect(c.said).toEqual([{ from: "builder", text: "Thank you, team!", kind: "star" }]);
    expect(c.fun.star()).toEqual({ agent: "builder", since: "2026-12-07" });
  });

  it("picks nobody after an empty week, and does not pick again", async () => {
    const c = clock(MONDAY(8), []);
    await c.fun.tick();
    expect(c.ledger.starOf("2026-12-07")).toBeNull();
    expect(c.fun.star()).toBeUndefined();
    expect(c.speech).not.toHaveBeenCalled();
  });
});
