import { describe, expect, it } from "vitest";
import { runPlanLine, type PlanLineDeps } from "./plan-line-run.ts";

const NOW = Date.parse("2026-12-07T15:10:00-05:00");
const IN_AN_HOUR = Math.floor(NOW / 1000) + 3600;
const KEY = "k".repeat(43);

const statusJson = JSON.stringify({
  session_id: "6b1f0c2e",
  cwd: "/home/me/secret-project",
  model: { id: "claude-opus-5-5" },
  cost: { total_cost_usd: 1.23 },
  rate_limits: {
    five_hour: { used_percentage: 42, resets_at: IN_AN_HOUR },
    seven_day: { used_percentage: 18, resets_at: IN_AN_HOUR + 86_400 },
  },
});

function fake(overrides: Partial<PlanLineDeps> = {}) {
  const printed: string[] = [];
  const posts: Array<{ body: object; port: number; token: string }> = [];
  const stamps: number[] = [];
  const deps: PlanLineDeps = {
    readStdin: () => Promise.resolve(statusJson),
    readOfficeEnv: () => `OFFICE_TOKEN=${KEY}\n`,
    env: {},
    now: () => NOW,
    readLastSent: () => undefined,
    writeLastSent: (ms) => {
      stamps.push(ms);
    },
    send: (body, address) => {
      posts.push({ body, ...address });
      return Promise.resolve("sent");
    },
    print: (text) => {
      printed.push(text);
    },
    ...overrides,
  };
  return { deps, printed, posts, stamps };
}

describe("the office's status line (spec: The office's status line)", () => {
  it("prints one short line and sends the two limits to the office", async () => {
    const f = fake();
    await runPlanLine(f.deps);
    expect(f.printed).toEqual(["Office · Plan 42% · week 18%"]);
    expect(f.posts).toEqual([
      {
        body: {
          fiveHour: { usedPercent: 42, resetsAt: IN_AN_HOUR },
          sevenDay: { usedPercent: 18, resetsAt: IN_AN_HOUR + 86_400 },
        },
        port: 4317,
        token: KEY,
      },
    ]);
    expect(f.stamps).toEqual([NOW]);
  });

  it("Nothing else leaves: no folder, model, session or cost reaches the office", async () => {
    const f = fake();
    await runPlanLine(f.deps);
    expect(JSON.stringify(f.posts.map((p) => p.body))).not.toMatch(/secret|opus|cost|6b1f|cwd/i);
  });

  it("sends at most once a minute", async () => {
    const f = fake({ readLastSent: () => NOW - 30_000 });
    await runPlanLine(f.deps);
    expect(f.printed).toEqual(["Office · Plan 42% · week 18%"]);
    expect(f.posts).toEqual([]);
  });

  it("sends again after a minute", async () => {
    const f = fake({ readLastSent: () => NOW - 61_000 });
    await runPlanLine(f.deps);
    expect(f.posts).toHaveLength(1);
  });

  it("sends nothing when there are no limits yet (before the first answer, or not a Pro or Max plan)", async () => {
    const f = fake({ readStdin: () => Promise.resolve(JSON.stringify({ cwd: "/x" })) });
    await runPlanLine(f.deps);
    expect(f.printed).toEqual(["Office"]);
    expect(f.posts).toEqual([]);
  });

  it("The office is closed: still prints its line, and carries on", async () => {
    const f = fake({ send: () => Promise.resolve("unreachable") });
    await runPlanLine(f.deps);
    expect(f.printed).toEqual(["Office · Plan 42% · week 18%"]);
  });

  it("only prints in Claude's cloud: there is no office there to send to", async () => {
    const f = fake({ env: { CLAUDE_CODE_REMOTE: "true" } });
    await runPlanLine(f.deps);
    expect(f.printed).toEqual(["Office · Plan 42% · week 18%"]);
    expect(f.posts).toEqual([]);
  });

  it("only prints when the office is not set up on this computer", async () => {
    const f = fake({
      readOfficeEnv: () => {
        throw new Error("ENOENT");
      },
    });
    await runPlanLine(f.deps);
    expect(f.printed).toEqual(["Office · Plan 42% · week 18%"]);
    expect(f.posts).toEqual([]);
  });

  it("prints just 'Office' for input it cannot read, and never throws", async () => {
    const f = fake({ readStdin: () => Promise.resolve("not json") });
    await runPlanLine(f.deps);
    expect(f.printed).toEqual(["Office"]);
  });

  it("still prints when it cannot keep the time it last sent", async () => {
    const f = fake({
      writeLastSent: () => {
        throw new Error("EACCES");
      },
    });
    await runPlanLine(f.deps);
    expect(f.printed).toEqual(["Office · Plan 42% · week 18%"]);
    expect(f.posts).toHaveLength(1);
  });

  it("uses the office's own port", async () => {
    const f = fake({ env: { OFFICE_PORT: "5000" } });
    await runPlanLine(f.deps);
    expect(f.posts[0]?.port).toBe(5000);
  });
});
