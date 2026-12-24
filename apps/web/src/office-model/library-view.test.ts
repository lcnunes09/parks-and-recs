import { describe, expect, it } from "vitest";
import {
  DIFF_MAX_LINES,
  parseLibraryAddress,
  MAX_RECOMMENDED_PROJECTS,
  projectsForLibrary,
  diffLines,
  headerWords,
  parseLibraryHistory,
  parseLibraryResult,
  parseLibraryCards,
  parseLibraryDetail,
  rulesInParts,
  sharingWords,
} from "./library-view.ts";

const card = {
  slug: "ios-builder",
  name: "iOS builder",
  short: "Builds iOS apps.",
  version: 4,
  mark: "Edited by you",
  shared: true,
  recommended: 2,
  hasDefault: true,
  newerDefault: false,
  suggestions: 0,
};

describe("reading the library cards the office sends", () => {
  it("keeps whole cards and drops anything odd", () => {
    expect(parseLibraryCards([card, { ...card, slug: "../x" }, { ...card, version: 0 }, "no"])).toEqual([
      card,
    ]);
  });

  it("drops a card with an unknown mark, a long line or a non-boolean flag", () => {
    expect(parseLibraryCards([{ ...card, mark: "Official" }])).toEqual([]);
    expect(parseLibraryCards([{ ...card, short: "x".repeat(91) }])).toEqual([]);
    expect(parseLibraryCards([{ ...card, shared: "yes" }])).toEqual([]);
    expect(parseLibraryCards("cards")).toBeUndefined();
  });
});

describe("reading one agent's words", () => {
  const detail = {
    ...card,
    description: "d",
    rules: "## Role\nYou build.",
    tools: ["Read"],
    projects: ["hub"],
  };

  it("keeps a whole agent and its save time", () => {
    expect(parseLibraryDetail({ ...detail, changedAt: 5 })).toEqual({ ...detail, changedAt: 5 });
  });

  it("refuses rules over 16 KB, a bad project list or no card facts", () => {
    expect(parseLibraryDetail({ ...detail, rules: "x".repeat(16_385) })).toBeUndefined();
    expect(parseLibraryDetail({ ...detail, projects: [1] })).toBeUndefined();
    expect(parseLibraryDetail({ description: "d" })).toBeUndefined();
    expect(parseLibraryDetail(null)).toBeUndefined();
  });
});

describe("the words of the pop-up", () => {
  it("splits the rules into the four parts and keeps text before the first heading as its own part", () => {
    expect(
      rulesInParts(
        "Intro line.\n\n## Role\nYou build.\n## Mission\nShip.\n## Core directives\n- Test first\n## Workflow\n1. Go",
      ),
    ).toEqual([
      { heading: "", text: "Intro line." },
      { heading: "Role", text: "You build." },
      { heading: "Mission", text: "Ship." },
      { heading: "Core directives", text: "- Test first" },
      { heading: "Workflow", text: "1. Go" },
    ]);
  });

  it("gives one unheaded part when the rules have no headings", () => {
    expect(rulesInParts("Just do it.")).toEqual([{ heading: "", text: "Just do it." }]);
    expect(rulesInParts("")).toEqual([]);
  });

  it("writes the header as version, mark and when", () => {
    const now = new Date(2026, 11, 23, 12, 0).getTime();
    const at = new Date(2026, 11, 23, 9, 12).getTime();
    expect(headerWords({ version: 4, mark: "Edited by you", changedAt: at }, now)).toBe(
      "v4 · Edited by you · Today 09:12",
    );
    const earlier = new Date(2026, 11, 20, 18, 5).getTime();
    expect(headerWords({ version: 4, mark: "Edited by you", changedAt: earlier }, now)).toBe(
      "v4 · Edited by you · 20 Dec 18:05",
    );
    expect(headerWords({ version: 1, mark: "Default" }, now)).toBe("v1 · Default");
  });

  it("says who can read it", () => {
    expect(sharingWords(true)).toBe("Shared");
    expect(sharingWords(false)).toBe("Only here");
  });
});

describe("reading the office's answer to a save", () => {
  it("reads a saved agent and a refusal with its fixed words", () => {
    expect(
      parseLibraryResult({ action: "save", slug: "builder", ok: true, version: 3, changed: true }),
    ).toEqual({ action: "save", slug: "builder", ok: true, version: 3, changed: true });
    expect(
      parseLibraryResult({
        action: "create",
        slug: "",
        ok: false,
        errors: [{ field: "description", reason: "Too long. 240 characters at most." }],
      }),
    ).toEqual({
      action: "create",
      slug: "",
      ok: false,
      errors: [{ field: "description", reason: "Too long. 240 characters at most." }],
    });
  });

  it("drops an answer that is not exactly one of those", () => {
    expect(
      parseLibraryResult({ action: "wipe", slug: "b", ok: true, version: 1, changed: true }),
    ).toBeUndefined();
    expect(
      parseLibraryResult({ action: "save", slug: "../x", ok: true, version: 1, changed: true }),
    ).toBeUndefined();
    expect(
      parseLibraryResult({ action: "save", slug: "b", ok: true, version: 0, changed: true }),
    ).toBeUndefined();
    expect(
      parseLibraryResult({ action: "save", slug: "b", ok: false, errors: [{ field: 1, reason: "x" }] }),
    ).toBeUndefined();
    expect(parseLibraryResult({ action: "save", slug: "b", ok: false, errors: [] })).toBeUndefined();
    expect(parseLibraryResult("no")).toBeUndefined();
  });
});

describe("reading the kept versions", () => {
  const entry = { version: 2, label: "Edited by you", short: "s", rules: "## Role\nx", changedAt: 5 };

  it("keeps whole entries, newest first as sent, at most twenty", () => {
    expect(parseLibraryHistory([entry, { ...entry, version: 1 }])).toEqual([entry, { ...entry, version: 1 }]);
    expect(
      parseLibraryHistory(Array.from({ length: 21 }, (_, n) => ({ ...entry, version: n + 1 }))),
    ).toBeUndefined();
  });

  it("drops an entry that is not exactly one, and refuses a list that is not a list", () => {
    expect(parseLibraryHistory([entry, { ...entry, rules: 3 }, { ...entry, version: 0 }])).toEqual([entry]);
    expect(parseLibraryHistory("no")).toBeUndefined();
    expect(parseLibraryHistory([{ ...entry, shipped: true }])).toEqual([{ ...entry, shipped: true }]);
  });
});

describe("Compare: lines removed and added", () => {
  it("marks the lines only in the old words as removed and only in the current words as added", () => {
    expect(diffLines("a\nb\nc", "a\nc\nd")).toEqual([
      { kind: "same", text: "a" },
      { kind: "removed", text: "b" },
      { kind: "same", text: "c" },
      { kind: "added", text: "d" },
    ]);
  });

  it("says nothing changed when the words are the same", () => {
    expect(diffLines("a\nb", "a\nb")?.every((line) => line.kind === "same")).toBe(true);
    expect(diffLines("", "")).toEqual([]);
  });

  it("handles words that share nothing", () => {
    expect(diffLines("x", "y")).toEqual([
      { kind: "removed", text: "x" },
      { kind: "added", text: "y" },
    ]);
  });

  it("lines up a long text quickly and refuses one past the line cap", () => {
    // 8 KB of mostly line breaks used to freeze the page: it is now a flat numeric table with a cap.
    const breaks = "\n".repeat(8000);
    expect(diffLines(breaks, "a")).toBeUndefined();
    expect(diffLines("a", breaks)).toBeUndefined();
    const lines = Array.from({ length: DIFF_MAX_LINES - 1 }, (_, i) => `line ${String(i)}`).join("\n");
    const started = Date.now();
    const out = diffLines(lines, `${lines}\nmore`);
    expect(out?.filter((line) => line.kind !== "same")).toEqual([{ kind: "added", text: "more" }]);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("the library address the office sends", () => {
  const word = "ab".repeat(16);
  it("accepts a web address that ends in /l/ and 32 hex characters, and the two plain states", () => {
    expect(parseLibraryAddress({ state: "ready", address: `https://r.example/l/${word}` })).toEqual({
      state: "ready",
      address: `https://r.example/l/${word}`,
    });
    expect(parseLibraryAddress({ state: "needs-sharing" })).toEqual({ state: "needs-sharing" });
    expect(parseLibraryAddress({ state: "unavailable" })).toEqual({ state: "unavailable" });
  });

  it("refuses anything else", () => {
    for (const address of [
      `javascript:alert(1)//l/${word}`,
      `https://r.example/l/${word}/index`,
      "https://r.example/l/short",
      `https://r.example/ l/${word}`,
      3,
    ])
      expect(parseLibraryAddress({ state: "ready", address })).toBeUndefined();
    expect(parseLibraryAddress({ state: "other" })).toBeUndefined();
  });
});

describe("the projects a new agent can recommend", () => {
  it("merges heard and seen names, each once, sorted", () => {
    expect(projectsForLibrary(["next-game", "hub"], ["hub", "alpha"])).toEqual(["alpha", "hub", "next-game"]);
  });

  it("leaves out the group for threads with no project name, empty names and names over 60 characters", () => {
    expect(projectsForLibrary(["unknown", "", "x".repeat(61)], ["hub", "y".repeat(60)])).toEqual([
      "hub",
      "y".repeat(60),
    ]);
  });

  it("keeps at most 50", () => {
    const many = Array.from({ length: 80 }, (_, i) => `p${String(i).padStart(2, "0")}`);
    const out = projectsForLibrary(many, []);
    expect(out).toHaveLength(MAX_RECOMMENDED_PROJECTS);
    expect(out.at(0)).toBe("p00");
    expect(out.at(-1)).toBe("p49");
  });
});
