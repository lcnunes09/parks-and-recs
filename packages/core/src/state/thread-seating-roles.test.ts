import { describe, expect, it } from "vitest";
import { seatThreads, type SeatingInput } from "./thread-seating.ts";

const MINUTE = 60_000;
const POOL = [
  "generalist",
  "spec-writer",
  "ux-designer",
  "builder",
  "reviewer",
  "qa-tester",
  "release-keeper",
];

let n = 0;
function thread(start: number, overrides: Partial<SeatingInput> = {}): SeatingInput {
  n += 1;
  return {
    key: `k${String(n)}`,
    sessionId: `s${String(n)}`,
    start,
    end: start + 60 * MINUTE,
    pool: POOL,
    unknown: ["generalist"],
    ...overrides,
  };
}
const as = (skill: string, start: number, overrides: Partial<SeatingInput> = {}) =>
  thread(start, { skill, ...overrides });
const who = (seats: ReturnType<typeof seatThreads>, input: SeatingInput) => seats.get(input.key)?.agentId;

describe("seating by the role a thread names", () => {
  it("seats each role on its own teammate and nobody else", () => {
    const threads = POOL.map((skill, i) => as(skill, i * MINUTE));
    const seats = seatThreads(threads);
    expect(threads.map((t) => who(seats, t))).toEqual(POOL);
  });

  it("does not give a busy reviewer's work to anyone else: it hires an extra reviewer", () => {
    const first = as("reviewer", 0);
    const second = as("reviewer", MINUTE);
    const seats = seatThreads([first, second]);
    expect(who(seats, first)).toBe("reviewer");
    expect(who(seats, second)).toBe("extra:nova");
    expect(seats.get(second.key)?.extra?.skill).toBe("reviewer");
  });

  it("keeps a thread with no role on Sam as a holding place, and an extra generalist when Sam is busy", () => {
    const first = thread(0);
    const second = thread(MINUTE);
    const seats = seatThreads([first, second]);
    expect(who(seats, first)).toBe("generalist");
    expect(who(seats, second)).toBe("extra:nova");
    expect(seats.get(second.key)?.extra?.skill).toBe("generalist");
  });

  it("lets the owner name more teammates for the holding place", () => {
    const own = { unknown: ["generalist", "qa-tester"] };
    const seats = seatThreads([thread(0, own), thread(MINUTE, own)]);
    expect([...seats.values()].map((s) => s.agentId)).toEqual(["generalist", "qa-tester"]);
  });

  it("frees a teammate when their thread has ended", () => {
    const first = as("builder", 0, { end: 5 * MINUTE });
    const second = as("builder", 10 * MINUTE);
    expect(who(seatThreads([first, second]), second)).toBe("builder");
  });

  it("keeps a tool's own teammate for its sessions (Codex) and shares extra names across tools", () => {
    const own = { pool: ["codex"], unknown: ["codex"], skill: "builder" };
    const one = thread(0, own);
    const two = thread(MINUTE, own);
    const claude = as("builder", 2 * MINUTE);
    const seats = seatThreads([one, two, claude]);
    expect([one, two, claude].map((t) => who(seats, t))).toEqual(["codex", "extra:nova", "builder"]);
  });

  it("gives the same seats whatever order the threads are listed in", () => {
    const threads = [as("builder", 0), as("builder", MINUTE), thread(2 * MINUTE), as("reviewer", 3 * MINUTE)];
    const forward = seatThreads(threads);
    const backward = seatThreads([...threads].reverse());
    for (const t of threads) expect(backward.get(t.key)).toEqual(forward.get(t.key));
  });

  it("looks at nothing but start, end and role, so every project is treated alike", () => {
    const a = as("builder", 0, { sessionId: "project-one-thread" });
    const b = as("spec-writer", MINUTE, { sessionId: "another-project-thread" });
    const seats = seatThreads([a, b]);
    expect([who(seats, a), who(seats, b)]).toEqual(["builder", "spec-writer"]);
  });
});

describe("hiring extras with the same role, then waiting in view", () => {
  const builder = (start: number, overrides: Partial<SeatingInput> = {}) => as("builder", start, overrides);

  it("hires at most the limit, then queues the next thread, shown as waiting for that role", () => {
    const leo = builder(0, { end: 100 * MINUTE });
    const hires = [1, 2].map((i) => builder(i * MINUTE, { end: 100 * MINUTE }));
    const waiter = builder(5 * MINUTE, { end: 200 * MINUTE });
    const seats = seatThreads([leo, ...hires, waiter], { maxExtras: 2 });
    expect(hires.map((h) => who(seats, h))).toEqual(["extra:nova", "extra:milo"]);
    const seat = seats.get(waiter.key);
    expect(seat?.waitedSince).toBe(5 * MINUTE);
    expect(seat?.from).toBe(100 * MINUTE);
    expect(seat?.skill).toBe("builder");
  });

  it("hires an extra for every thread with nobody free, with no limit unless one is set", () => {
    const threads = [
      builder(0, { end: 100 * MINUTE }),
      builder(MINUTE, { end: 100 * MINUTE }),
      as("reviewer", 2 * MINUTE, { end: 100 * MINUTE }),
      as("reviewer", 3 * MINUTE, { end: 100 * MINUTE }),
      builder(4 * MINUTE, { end: 100 * MINUTE }),
      builder(5 * MINUTE, { end: 100 * MINUTE }),
      builder(6 * MINUTE, { end: 500 * MINUTE }),
    ];
    const seats = seatThreads(threads);
    expect(threads.filter((t) => seats.get(t.key)?.extra !== undefined)).toHaveLength(5);
    for (const t of threads) expect(seats.get(t.key)?.from).toBe(t.start);
  });

  it("gives a freed teammate to the thread that arrived first", () => {
    const leo = builder(0, { end: 50 * MINUTE });
    const first = builder(MINUTE, { end: 300 * MINUTE });
    const second = builder(2 * MINUTE, { end: 300 * MINUTE });
    const seats = seatThreads([leo, first, second], { maxExtras: 0 });
    expect(who(seats, first)).toBe("builder");
    expect(seats.get(first.key)?.from).toBe(50 * MINUTE);
    expect(seats.get(second.key)?.from).toBe(Number.POSITIVE_INFINITY);
  });

  it("gives a freed hire slot to a waiting thread as a hire with its role", () => {
    const leo = builder(0, { end: 500 * MINUTE });
    const hire = builder(MINUTE, { end: 40 * MINUTE });
    const waiter = builder(2 * MINUTE, { end: 500 * MINUTE });
    const seats = seatThreads([leo, hire, waiter], { maxExtras: 1 });
    expect(who(seats, waiter)).toBe("extra:nova");
    expect(seats.get(waiter.key)?.from).toBe(40 * MINUTE);
  });

  it("serves two projects' threads by arrival, not by project", () => {
    const leo = builder(0, { end: 100 * MINUTE });
    const early = builder(MINUTE, { sessionId: "project-b-early", end: 500 * MINUTE });
    const late = builder(2 * MINUTE, { sessionId: "project-a-late", end: 500 * MINUTE });
    const seats = seatThreads([leo, late, early], { maxExtras: 0 });
    expect(seats.get(early.key)?.from).toBe(100 * MINUTE);
    expect(seats.get(late.key)?.from).toBe(Number.POSITIVE_INFINITY);
  });

  it("never hires when the limit is zero", () => {
    const leo = builder(0, { end: 500 * MINUTE });
    const second = builder(MINUTE, { end: 500 * MINUTE });
    const seats = seatThreads([leo, second], { maxExtras: 0 });
    expect(seats.get(second.key)?.from).toBe(Number.POSITIVE_INFINITY);
  });

  it("keeps hiring past the old limits, numbering names when the spare names run out", () => {
    const threads = Array.from({ length: 40 }, (_, i) => builder(i * MINUTE, { end: 500 * MINUTE }));
    const seats = seatThreads(threads);
    expect(threads.filter((t) => seats.get(t.key)?.extra !== undefined)).toHaveLength(39);
    expect(new Set(threads.map((t) => seats.get(t.key)?.agentId)).size).toBe(40);
    for (const t of threads) expect(seats.get(t.key)?.from).toBe(t.start);
  });

  it("counts a set limit for each role, so one busy role never stops another", () => {
    const threads = [
      builder(0, { end: 500 * MINUTE }),
      builder(MINUTE, { end: 500 * MINUTE }),
      builder(2 * MINUTE, { end: 500 * MINUTE }),
      as("reviewer", 3 * MINUTE, { end: 500 * MINUTE }),
      as("reviewer", 4 * MINUTE, { end: 500 * MINUTE }),
    ];
    const seats = seatThreads(threads, { maxExtras: 1 });
    expect(seats.get(threads[1]?.key as string)?.extra?.skill).toBe("builder");
    expect(seats.get(threads[2]?.key as string)?.from).toBe(Number.POSITIVE_INFINITY);
    expect(seats.get(threads[4]?.key as string)?.extra?.skill).toBe("reviewer");
  });

  it("queues the same way in any listing order", () => {
    const threads = [
      builder(0, { end: 100 * MINUTE }),
      builder(MINUTE),
      builder(2 * MINUTE),
      builder(3 * MINUTE),
    ];
    const forward = seatThreads(threads, { maxExtras: 1 });
    const backward = seatThreads([...threads].reverse(), { maxExtras: 1 });
    for (const t of threads) expect(backward.get(t.key)).toEqual(forward.get(t.key));
  });
});
