import { describe, expect, it } from "vitest";
import { EXTRA_NAMES, seatThreads, type SeatingInput } from "./thread-seating.ts";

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
    end: start + 30 * MINUTE,
    pool: POOL,
    unknown: POOL,
    ...overrides,
  };
}
const agentOf = (seats: ReturnType<typeof seatThreads>, input: SeatingInput) => seats.get(input.key)?.agentId;

describe("seatThreads", () => {
  it("gives four threads four different teammates, Sam first", () => {
    const threads = [0, 1, 2, 3].map((i) => thread(i * MINUTE));
    const seats = seatThreads(threads);
    expect(threads.map((t) => agentOf(seats, t))).toEqual([
      "generalist",
      "spec-writer",
      "ux-designer",
      "builder",
    ]);
  });

  it("seats two threads with no role as Generalists: Sam, then an extra Generalist (role not chosen)", () => {
    const only = { unknown: ["generalist"] };
    const first = thread(0, only);
    const second = thread(MINUTE, only);
    const seats = seatThreads([first, second]);
    expect(agentOf(seats, first)).toBe("generalist");
    expect(agentOf(seats, second)).toMatch(/^extra:/);
    expect(seats.get(second.key)?.extra?.skill).toBe("generalist");
  });

  it("gives the same answer whatever order the sessions are listed in", () => {
    const threads = [0, 1, 2, 3, 4].map((i) => thread(i * MINUTE));
    const forwards = seatThreads(threads);
    const backwards = seatThreads([...threads].reverse());
    for (const t of threads) expect(agentOf(backwards, t)).toBe(agentOf(forwards, t));
  });

  it("keeps a thread on its teammate while later threads come and go", () => {
    const first = thread(0, { end: 10 * 60 * MINUTE });
    const later = thread(60 * MINUTE, { end: 61 * MINUTE });
    const seats = seatThreads([first, later]);
    expect(agentOf(seats, first)).toBe("generalist");
    expect(agentOf(seats, later)).toBe("spec-writer");
  });

  it("frees a teammate when its thread has ended", () => {
    const first = thread(0, { end: 5 * MINUTE });
    const second = thread(10 * MINUTE);
    const seats = seatThreads([first, second]);
    expect(agentOf(seats, second)).toBe("generalist");
  });

  it("gives the spec writer role to the spec writer and the builder role to the builder when free", () => {
    const spec = thread(0, { skill: "spec-writer" });
    const fix = thread(1 * MINUTE, { skill: "builder" });
    const seats = seatThreads([spec, fix]);
    expect(agentOf(seats, spec)).toBe("spec-writer");
    expect(agentOf(seats, fix)).toBe("builder");
  });

  it("brings an extra when the matching teammate is busy, never someone with another role", () => {
    const one = thread(0, { skill: "builder" });
    const two = thread(1 * MINUTE, { skill: "builder" });
    const seats = seatThreads([one, two]);
    expect(agentOf(seats, one)).toBe("builder");
    expect(agentOf(seats, two)).toBe("extra:nova");
  });

  it("brings extra Nova for an eighth thread, with no extra while someone is free", () => {
    const seven = Array.from({ length: 7 }, (_, i) => thread(i * MINUTE));
    const eighth = thread(7 * MINUTE);
    const seats = seatThreads([...seven, eighth]);
    expect(agentOf(seats, eighth)).toBe("extra:nova");
    expect(seats.get(eighth.key)?.extra?.name).toBe("Nova");
    for (const t of seven) expect(seats.get(t.key)?.extra).toBeUndefined();
  });

  it("lets the extra leave, and the next extra reuse the name", () => {
    const seven = Array.from({ length: 7 }, (_, i) => thread(i * MINUTE, { end: 600 * MINUTE }));
    const first = thread(7 * MINUTE, { end: 20 * MINUTE });
    const second = thread(30 * MINUTE);
    const seats = seatThreads([...seven, first, second]);
    expect(agentOf(seats, first)).toBe("extra:nova");
    expect(agentOf(seats, second)).toBe("extra:nova");
  });

  it("names a second overlapping extra Juno and numbers them after the spare names", () => {
    const seven = Array.from({ length: 7 }, (_, i) => thread(i * MINUTE, { end: 600 * MINUTE }));
    const extras = Array.from({ length: EXTRA_NAMES.length + 1 }, (_, i) =>
      thread((10 + i) * MINUTE, { end: 600 * MINUTE }),
    );
    const seats = seatThreads([...seven, ...extras], { maxExtras: 20 });
    expect(agentOf(seats, extras[0] as SeatingInput)).toBe("extra:nova");
    expect(agentOf(seats, extras[1] as SeatingInput)).toBe("extra:juno");
    expect(agentOf(seats, extras[EXTRA_NAMES.length] as SeatingInput)).toBe("extra:nova-2");
  });

  it("gives an extra the same name and look from the same session id", () => {
    const seven = Array.from({ length: 7 }, (_, i) => thread(i * MINUTE, { end: 600 * MINUTE }));
    const eighth = thread(8 * MINUTE, { sessionId: "abc-123" });
    const a = seatThreads([...seven, eighth]).get(eighth.key)?.extra;
    const b = seatThreads([...seven, eighth]).get(eighth.key)?.extra;
    expect(a).toEqual(b);
    expect(a?.look.shirt).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("seats another tool's threads from its own pool, and shares extra names across pools", () => {
    const own = { pool: ["codex"], unknown: ["codex"] };
    const one = thread(0, own);
    const two = thread(1 * MINUTE, own);
    const three = thread(2 * MINUTE, own);
    const seats = seatThreads([one, two, three]);
    expect(agentOf(seats, one)).toBe("codex");
    expect(agentOf(seats, two)).toBe("extra:nova");
    expect(agentOf(seats, three)).toBe("extra:juno");
  });
});
