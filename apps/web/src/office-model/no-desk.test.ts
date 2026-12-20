import type { ThreadBoard, WaitingThread } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import type { AgentRow } from "../store/office-store.ts";
import { buildThreadPanel, noDeskCount, panelCounts, phaseWords, type PanelRow } from "./thread-panel.ts";

/** show-working-threads-without-desk: a thread in line keeps its own state, and "Waiting" is for no work yet. */

const NOW = Date.UTC(2026, 11, 20, 12, 0);
const MIN = 60_000;
const row = (agentId: string, name: string, title: string): AgentRow =>
  ({ agentId, title, member: { name, title }, state: "idle" }) as AgentRow;
const team = [row("builder", "Leo", "Builder"), row("generalist", "Sam", "Generalist")];

/** A thread in line; `drop` names facts it has not reported (never set to undefined). */
const inLine = (
  over: Partial<WaitingThread> = {},
  drop: readonly (keyof WaitingThread)[] = [],
): WaitingThread => {
  const thread: Record<string, unknown> = {
    sessionId: "w1",
    project: "parks-and-recs",
    sessionName: "Builder: show it",
    skill: "builder",
    since: NOW - 14 * MIN,
    lastHeardAt: NOW - MIN,
    ...over,
  };
  return Object.fromEntries(
    Object.entries(thread).filter(([key]) => !drop.includes(key as keyof WaitingThread)),
  ) as unknown as WaitingThread;
};
const lineRow = (...threads: WaitingThread[]): PanelRow => {
  const board: ThreadBoard = { lone: [], waiting: threads };
  const result = buildThreadPanel({ rows: team, features: [], threads: board, names: {}, now: NOW });
  return result.groups[0]?.rows[0] as PanelRow;
};

describe("words of a thread in line", () => {
  it("says Working · no desk yet for a thread that works", () => {
    const shown = lineRow(inLine({ state: "thinking", worked: true }));
    expect(shown.stateWords).toBe("Working · no desk yet");
    expect(shown).toMatchObject({ state: "working", phase: "working" });
  });

  it("names the tool it uses, as any working row does", () => {
    const shown = lineRow(inLine({ state: "calling_tool", tool: "Edit", worked: true }));
    expect(shown.stateWords).toBe("Working · no desk yet");
    expect(shown.doing).toBeDefined();
  });

  it("says Has an answer for you · no desk yet for a reply, in the quiet style", () => {
    const shown = lineRow(inLine({ state: "replied", worked: true }));
    expect(shown.stateWords).toBe("Has an answer for you · no desk yet");
    expect(shown).toMatchObject({ state: "quiet", phase: "answered" });
  });

  it("says the ordinary quiet line plus no desk yet for a thread that went quiet", () => {
    const shown = lineRow(inLine({ state: "thinking", worked: true, lastHeardAt: NOW - 12 * MIN }));
    expect(shown.stateWords).toBe("No news for 12 min · no desk yet");
    expect(shown).toMatchObject({ state: "quiet", phase: "silent" });
  });

  it("shows a thread that asks as Needs you, with no desk note", () => {
    const shown = lineRow(inLine({ state: "blocked", tool: "Bash", worked: true, runsIn: "cloud" }));
    expect(shown.stateWords).toBe("Allow this action");
    expect(shown).toMatchObject({ state: "needs", phase: "needs" });
    expect(shown.stateWords).not.toContain("no desk yet");
  });

  it("keeps Waiting, minutes and place in line only for a thread that did no work yet", () => {
    const shown = lineRow(inLine({ state: "idle" }));
    expect(shown.stateWords).toBe("Waiting 14 min for a Builder · first in line");
    expect(shown).toMatchObject({ state: "line", phase: "seat" });
  });

  it("keeps Waiting for a record that carries no facts (an older note)", () => {
    expect(lineRow(inLine()).stateWords).toBe("Waiting 14 min for a Builder · first in line");
  });

  it("shows no minutes or place in line on a working row", () => {
    const words = lineRow(inLine({ state: "thinking", worked: true })).stateWords;
    expect(words).not.toMatch(/min|in line|Waiting/);
  });
});

describe("what a row in line carries", () => {
  it("has the stage bar of its role, with the project", () => {
    const shown = lineRow(inLine({ state: "thinking", worked: true }));
    expect(shown.steps.map((s) => [s.label, s.tone])).toEqual([["Build", "now"]]);
    expect(shown.project).toBe("parks-and-recs");
  });

  it("names the role, the cloud and the model only where known", () => {
    const known = lineRow(
      inLine({ state: "thinking", worked: true, runsIn: "cloud", model: "claude-sonnet-5-5" }),
    );
    expect(known.noDesk).toEqual({ role: "Builder", cloud: true, model: "Sonnet 5.5" });
    const unknown = lineRow(inLine({ state: "thinking", worked: true }));
    expect(unknown.noDesk).toEqual({ role: "Builder" });
  });

  it("gives no teammate, no name guess and no link", () => {
    const shown = lineRow(inLine({ state: "thinking", worked: true }));
    expect(shown.holder).toBeUndefined();
    expect(shown.links).toEqual({});
  });

  it("marks a thread with no title as needing a fix, and invents nothing else", () => {
    const shown = lineRow(inLine({ state: "thinking", worked: true }, ["sessionName"]));
    expect(shown.needsFixing).toBe("Needs fixing: no title");
    expect(lineRow(inLine({ state: "thinking", worked: true })).needsFixing).toBeUndefined();
  });
});

describe("counts of threads without a desk", () => {
  const board = (...threads: WaitingThread[]) =>
    buildThreadPanel({
      rows: team,
      features: [],
      threads: { lone: [], waiting: threads },
      names: {},
      now: NOW,
    });

  it("counts working and replied threads without a desk, never threads that did no work yet", () => {
    const panel = board(
      inLine({ sessionId: "a", state: "thinking", worked: true }),
      inLine({ sessionId: "b", state: "replied", worked: true }),
      inLine({ sessionId: "c", state: "idle" }),
    );
    expect(noDeskCount(panel)).toBe(2);
  });

  it("is zero when nobody is without a desk", () => {
    expect(noDeskCount(board(inLine({ state: "idle" })))).toBe(0);
    expect(noDeskCount(board())).toBe(0);
  });

  it("says working and waiting separately in the header", () => {
    const panel = board(
      inLine({ sessionId: "a", state: "thinking", worked: true }),
      inLine({ sessionId: "b", state: "calling_tool", tool: "Edit", worked: true }),
      inLine({ sessionId: "c", state: "idle" }),
    );
    expect(phaseWords(panelCounts(panel))).toEqual(["2 working", "1 waiting"]);
  });
});
