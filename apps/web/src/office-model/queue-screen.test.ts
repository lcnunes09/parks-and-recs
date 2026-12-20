import { describe, expect, it } from "vitest";
import type { PanelRow, ProjectGroup } from "./thread-panel.ts";
import { askKindWords, screenAsksOf, waitingSince } from "./queue-screen.ts";

const row = (over: Partial<PanelRow>): PanelRow => ({
  key: "k",
  phase: "needs",
  title: "Thread",
  project: "p",
  state: "needs",
  stateWords: "Needs you",
  steps: [],
  links: {},
  ...over,
});

const group = (rows: PanelRow[]): ProjectGroup =>
  ({
    project: "p",
    name: "p",
    waiting: rows.length,
    working: 0,
    counts: {},
    rows,
  }) as unknown as ProjectGroup;

describe("what the wall screen lists (spec: office-siren)", () => {
  it("lists only rows that wait on her, longest wait first, across every project", () => {
    const groups = [
      group([
        row({ key: "a", title: "A", since: 300 }),
        row({ key: "w", title: "Working", phase: "working", state: "working" }),
      ]),
      group([row({ key: "b", title: "B", since: 100 }), row({ key: "c", title: "C", since: 200 })]),
    ];
    expect(screenAsksOf(groups).map((a) => a.title)).toEqual(["B", "C", "A"]);
  });

  it("puts a row with no wait time last, in the order given", () => {
    const groups = [group([row({ title: "Late" }), row({ title: "Early", since: 5 })])];
    expect(screenAsksOf(groups).map((a) => a.title)).toEqual(["Early", "Late"]);
  });

  it("names the kind of ask in the office's own short words", () => {
    expect(askKindWords(row({ ask: { kind: "allow", text: "x", canAnswer: true } }))).toBe("Needs your OK");
    expect(askKindWords(row({ ask: { kind: "question", text: "x", canAnswer: true } }))).toBe(
      "Has a question",
    );
    expect(askKindWords(row({ approvalStep: "Spec" }))).toBe("Approve Spec");
    expect(askKindWords(row({}))).toBe("Needs you");
  });

  it("never reads text an agent wrote: only the title and the kind", () => {
    const [line] = screenAsksOf([
      group([row({ title: "T", ask: { kind: "allow", text: "secret words", canAnswer: true } })]),
    ]);
    expect(JSON.stringify(line)).not.toContain("secret");
  });

  it("uses a stand-in title for a row that has none", () => {
    expect(screenAsksOf([group([row({ title: "", titleMissing: true })])])[0]?.title).toBe("Untitled thread");
  });
});

describe("how long asks have waited, in this window", () => {
  it("starts when the count goes up from 0 and counts from there", () => {
    expect(waitingSince(undefined, 0, 1000)).toBeUndefined();
    expect(waitingSince(undefined, 2, 1000)).toBe(1000);
    expect(waitingSince(1000, 3, 5000)).toBe(1000);
  });
  it("stops when nothing waits", () => {
    expect(waitingSince(1000, 0, 5000)).toBeUndefined();
  });
});
