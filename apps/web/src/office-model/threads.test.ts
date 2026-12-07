import { describe, expect, it } from "vitest";
import { threadList } from "./threads.ts";
import type { ThreadWork, WorkView } from "./work.ts";

const thread = (sessionId: string, week: number, today = 0, extra: Partial<ThreadWork> = {}): ThreadWork => ({
  sessionId,
  agentId: "builder",
  today,
  week,
  ...extra,
});
const work = (threads: ThreadWork[]): WorkView => ({ agents: {}, threads, days: [] });

describe("threadList (spec thread-usage: Threads using the most)", () => {
  it("lists the biggest first with a short number and a whole-percent share (The biggest thread first)", () => {
    const list = threadList(
      work([
        thread("small", 50_000_000, 0, { title: "Add a louder needs-you alert" }),
        thread("big", 1_100_000_000, 0, { title: "Make the office one continuous place" }),
        thread("rest", 550_000_000, 0, { title: "Everything else" }),
      ]),
      "week",
    );
    expect(list.rows.map((r) => [r.title, r.words, r.percent])).toEqual([
      ["Make the office one continuous place", "1.1B", 65],
      ["Everything else", "550M", 32],
      ["Add a louder needs-you alert", "50M", 3],
    ]);
    expect(list.total).toBe(1_700_000_000);
  });

  it("counts only today when asked, and leaves out threads quiet today (Today or this week)", () => {
    const list = threadList(
      work([
        thread("a", 900, 100, { title: "A" }),
        thread("b", 500, 0, { title: "B" }),
        thread("c", 80, 300),
      ]),
      "today",
    );
    expect(list.rows.map((r) => [r.sessionId, r.words, r.percent])).toEqual([
      ["c", "300", 75],
      ["a", "100", 25],
    ]);
    expect(list.total).toBe(400);
  });

  it('calls a thread with no title "Untitled session" and keeps its agent (A thread with no title)', () => {
    const list = threadList(work([thread("a", 10, 0, { agentId: "leo" })]), "week");
    expect(list.rows[0]).toMatchObject({ title: "Untitled session", agentId: "leo" });
  });

  it("gives an empty list and no division by zero when nothing was used", () => {
    expect(threadList(work([]), "week")).toEqual({ rows: [], total: 0 });
    expect(threadList(work([thread("a", 0, 0)]), "today")).toEqual({ rows: [], total: 0 });
  });
});
