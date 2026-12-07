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
const who = (seats: ReturnType<typeof seatThreads>, input: SeatingInput) => seats.get(input.key)?.agentId;

describe("seating by role", () => {
  it("never puts an investigation on the spec writer, even when Sam is busy", () => {
    const sam = thread(0, { kind: "research" });
    const probe = thread(MINUTE, { kind: "investigate" });
    const seats = seatThreads([sam, probe]);
    expect(who(seats, sam)).toBe("generalist");
    expect(who(seats, probe)).toBe("builder");
  });

  it("sends research to the generalist and review, testing, design and release to their teammates", () => {
    const kinds = [
      ["research", "generalist"],
      ["review", "reviewer"],
      ["test", "qa-tester"],
      ["design", "ux-designer"],
      ["release", "release-keeper"],
      ["docs", "spec-writer"],
    ] as const;
    const threads = kinds.map(([kind], i) => thread(i * MINUTE, { kind }));
    const seats = seatThreads(threads);
    expect(threads.map((t) => who(seats, t))).toEqual(kinds.map(([, teammate]) => teammate));
  });

  it("brings an extra teammate when the fitting one is busy, never someone with another role", () => {
    const first = thread(0, { kind: "fix" });
    const second = thread(MINUTE, { kind: "fix" });
    const seats = seatThreads([first, second]);
    expect(who(seats, first)).toBe("builder");
    expect(who(seats, second)).toBe("extra:nova");
    expect(seats.get(second.key)?.extra?.name).toBe("Nova");
  });

  it("gives unknown work to Sam, and an extra when Sam is busy", () => {
    const first = thread(0);
    const second = thread(MINUTE);
    const seats = seatThreads([first, second]);
    expect(who(seats, first)).toBe("generalist");
    expect(who(seats, second)).toBe("extra:nova");
  });

  it("lets the owner name more teammates for unknown work", () => {
    const first = thread(0, { unknown: ["generalist", "qa-tester"] });
    const second = thread(MINUTE, { unknown: ["generalist", "qa-tester"] });
    const seats = seatThreads([first, second]);
    expect(who(seats, second)).toBe("qa-tester");
  });

  it("keeps a tool's own teammate for its sessions (Codex)", () => {
    const codex = thread(0, { kind: "fix", pool: ["codex"], unknown: ["codex"] });
    expect(who(seatThreads([codex]), codex)).toBe("codex");
  });
});

describe("handing a thread from phase to phase", () => {
  it("hands a thread from the spec writer to the builder and frees the spec writer", () => {
    const work = thread(0, {
      phases: [
        { at: 0, kind: "spec" },
        { at: 20 * MINUTE, kind: "feat" },
      ],
    });
    const next = thread(30 * MINUTE, { kind: "docs" });
    const seats = seatThreads([work, next]);
    expect(who(seats, work)).toBe("builder");
    expect(seats.get(work.key)?.before).toEqual(["spec-writer"]);
    expect(who(seats, next)).toBe("spec-writer");
  });

  it("does not free the earlier teammate before the hand-over", () => {
    const work = thread(0, {
      phases: [
        { at: 0, kind: "spec" },
        { at: 20 * MINUTE, kind: "feat" },
      ],
    });
    const early = thread(10 * MINUTE, { kind: "docs" });
    const seats = seatThreads([work, early]);
    expect(who(seats, early)).toBe("extra:nova");
  });

  it("uses an extra for the next phase when its teammate is busy, and frees the earlier teammate", () => {
    const leo = thread(0, { kind: "fix" });
    const work = thread(MINUTE, {
      phases: [
        { at: MINUTE, kind: "spec" },
        { at: 20 * MINUTE, kind: "feat" },
      ],
    });
    const later = thread(25 * MINUTE, { kind: "docs" });
    const seats = seatThreads([leo, work, later]);
    expect(who(seats, work)).toBe("extra:nova");
    expect(seats.get(work.key)?.before).toEqual(["spec-writer"]);
    expect(who(seats, later)).toBe("spec-writer");
  });

  it("shows no hand-over when both phases fit the same teammate", () => {
    const work = thread(0, {
      phases: [
        { at: 0, kind: "feat" },
        { at: 20 * MINUTE, kind: "fix" },
      ],
    });
    const seat = seatThreads([work]).get(work.key);
    expect(seat?.agentId).toBe("builder");
    expect(seat?.before ?? []).toEqual([]);
  });

  it("lists each earlier teammate once, in order, for Leo to Iris to Leo", () => {
    const work = thread(0, {
      phases: [
        { at: 0, kind: "feat" },
        { at: 10 * MINUTE, kind: "spec" },
        { at: 20 * MINUTE, kind: "fix" },
      ],
    });
    const seat = seatThreads([work]).get(work.key);
    expect(seat?.agentId).toBe("builder");
    expect(seat?.before).toEqual(["spec-writer"]);
  });

  it("records where each phase sat, for the feature board", () => {
    const work = thread(0, {
      phases: [
        { at: 0, kind: "spec" },
        { at: 20 * MINUTE, kind: "feat" },
      ],
    });
    const segments = seatThreads([work]).get(work.key)?.segments;
    expect(segments?.map((s) => [s.agentId, s.from])).toEqual([
      ["spec-writer", 0],
      ["builder", 20 * MINUTE],
    ]);
  });

  it("gives the same seats whatever order the threads are listed in", () => {
    const a = thread(0, {
      phases: [
        { at: 0, kind: "spec" },
        { at: 10 * MINUTE, kind: "feat" },
      ],
    });
    const b = thread(MINUTE, { kind: "docs" });
    const c = thread(2 * MINUTE, { kind: "fix" });
    const forward = seatThreads([a, b, c]);
    const backward = seatThreads([c, b, a]);
    for (const t of [a, b, c]) expect(backward.get(t.key)).toEqual(forward.get(t.key));
  });
});
