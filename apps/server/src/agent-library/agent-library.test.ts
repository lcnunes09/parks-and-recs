import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentDefinition, LibraryRecord } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { AgentLibrary, type LibraryEvent } from "./agent-library.ts";
import { SqliteVersionBook } from "./sqlite-version-book.ts";

const shipped: AgentDefinition = {
  slug: "builder",
  name: "builder",
  short: "Builds.",
  description: "Builds things test first.",
  rules: "## Role\nYou build.",
  parts: {},
  model: "claude-sonnet-5-5",
  tools: ["Read"],
  version: 1,
};
const draft = (over: Record<string, unknown> = {}) => ({
  short: "Builds.",
  description: "Builds things test first.",
  rules: "## Role\nYou build.",
  projects: [] as string[],
  shared: true,
  ...over,
});

function setup() {
  const book = SqliteVersionBook.open(join(mkdtempSync(join(tmpdir(), "library-")), "office.db"));
  const events: LibraryEvent[] = [];
  let now = 1000;
  const library = new AgentLibrary({
    book,
    shipped: () => [shipped],
    publish: (event) => events.push(event),
    clock: () => now++,
  });
  return { book, library, events };
}

describe("AgentLibrary.save", () => {
  it("makes version 2 from the shipped version 1 on the first real change, and tells the windows", () => {
    const { library, events } = setup();
    const result = library.save("builder", draft({ rules: "## Role\nYou build well." }));
    expect(result).toMatchObject({ ok: true, version: 2 });
    expect(library.effective("builder")?.definition.version).toBe(2);
    expect(events).toEqual([{ kind: "agent_library_changed" }]);
  });

  it("does not raise the version when nothing changed", () => {
    const { library, events } = setup();
    expect(library.save("builder", draft())).toMatchObject({ ok: true, version: 1, changed: false });
    expect(events).toEqual([]);
  });

  it("raises the version only for short, description or rules; sharing and projects keep it", () => {
    const { library } = setup();
    library.save("builder", draft({ short: "Builds well." }));
    const second = library.save(
      "builder",
      draft({ short: "Builds well.", shared: false, projects: ["Pocket game"] }),
    );
    expect(second).toMatchObject({ ok: true, version: 2 });
    expect(library.effective("builder")).toMatchObject({ shared: false, projects: ["Pocket game"] });
  });

  it("refuses a bad draft with fixed words and keeps nothing", () => {
    const { library, events } = setup();
    const result = library.save("builder", draft({ short: "x".repeat(91) }));
    expect(result).toEqual({
      ok: false,
      errors: [{ field: "short", reason: "Too long. 90 characters at most." }],
    });
    expect(library.effective("builder")?.definition.version).toBe(1);
    expect(events).toEqual([]);
  });

  it("refuses an unknown agent unless it is created", () => {
    const { library } = setup();
    expect(library.save("nobody", draft()).ok).toBe(false);
    expect(library.create("ios-builder", { ...draft(), name: "iOS builder" })).toMatchObject({
      ok: true,
      version: 1,
    });
    expect(library.effective("ios-builder")?.shared).toBe(true);
  });

  it("keeps the latest twenty versions", () => {
    const { library } = setup();
    for (let i = 0; i < 25; i++) library.save("builder", draft({ rules: `## Role\nVersion ${i}` }));
    const history = library.history("builder");
    expect(history).toHaveLength(20);
    expect(history[0]?.definition.version).toBe(26);
  });
});

describe("AgentLibrary.restore and useDefault", () => {
  it("restores an old version as a new one, at once", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nTwo" }));
    library.save("builder", draft({ rules: "## Role\nThree" }));
    const result = library.restore("builder", 2);
    expect(result).toMatchObject({ ok: true, version: 4 });
    expect(library.effective("builder")?.definition.rules).toBe("## Role\nTwo");
    expect(library.history("builder").map((v) => v.definition.version)).toEqual([4, 3, 2]);
  });

  it("refuses to restore a version that is not kept", () => {
    const { library } = setup();
    expect(library.restore("builder", 9).ok).toBe(false);
  });

  it("use the default makes the shipped words a new version", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nMine" }));
    expect(library.useDefault("builder")).toMatchObject({ ok: true, version: 3 });
    expect(library.effective("builder")?.definition.rules).toBe("## Role\nYou build.");
  });
});

describe("AgentLibrary.propose", () => {
  it("only stores a proposal; the effective version is unchanged until it is accepted", () => {
    const { library } = setup();
    library.propose("builder", draft({ rules: "## Role\nProposed" }));
    expect(library.effective("builder")?.definition.version).toBe(1);
    expect(library.proposals("builder")).toHaveLength(1);
    expect(library.accept("builder")).toMatchObject({ ok: true, version: 2 });
    expect(library.effective("builder")?.source).toBe("Proposed by the retrospective");
    expect(library.proposals("builder")).toHaveLength(0);
  });

  it("a proposal that fails the checks is refused", () => {
    const { library } = setup();
    expect(library.propose("builder", draft({ rules: "key sk-abcdefghijklmnop" })).ok).toBe(false);
  });
});

describe("AgentLibrary newer shipped version", () => {
  it("is offered, never applied", () => {
    const { book, events } = setup();
    let current = shipped;
    const library = new AgentLibrary({
      book,
      shipped: () => [current],
      publish: (e) => events.push(e),
      clock: () => 1,
    });
    library.save("builder", draft({ rules: "## Role\nMine" }));
    current = { ...shipped, version: 2, rules: "## Role\nNew default" };
    const effective = library.effective("builder");
    expect(effective?.newerShipped).toBe(true);
    expect(effective?.definition.rules).toBe("## Role\nMine");
  });
});

describe("AgentLibrary edges", () => {
  it("lists shipped and owner-made agents together, sorted", () => {
    const { library } = setup();
    library.create("ios-builder", { ...draft(), name: "iOS builder" });
    expect(library.list().map((a) => a.definition.slug)).toEqual(["builder", "ios-builder"]);
    expect(library.effective("ios-builder")).toMatchObject({ source: "Edited by you", newerShipped: false });
    expect(library.effective("nobody")).toBeUndefined();
  });

  it("refuses a duplicate or badly spelled address, an unknown agent and a missing proposal", () => {
    const { library } = setup();
    expect(library.create("builder", { ...draft(), name: "Again" }).ok).toBe(false);
    expect(library.create("Bad Slug", { ...draft(), name: "Bad" }).ok).toBe(false);
    expect(library.useDefault("nobody").ok).toBe(false);
    expect(library.accept("builder").ok).toBe(false);
    expect(library.save("nobody", draft()).ok).toBe(false);
  });

  it("refuses too many or unsafe project names", () => {
    const { library } = setup();
    expect(
      library.save("builder", draft({ projects: Array.from({ length: 21 }, (_, i) => `p${i}`) })).ok,
    ).toBe(false);
    expect(library.save("builder", draft({ projects: ["<b>x</b>"] })).ok).toBe(false);
  });

  it("skips a stored version that can no longer be read", () => {
    const { book, library } = setup();
    book.append({ slug: "builder", version: 9, json: "{not json", changedAt: 1 });
    expect(library.history("builder")).toEqual([]);
  });
});

describe("AgentLibrary review fixes", () => {
  it("refuses a model that needs the owner's OK and a tool that is not known, with fixed words", () => {
    const { library } = setup();
    expect(library.save("builder", draft({ model: "claude-opus-5-6" }))).toEqual({
      ok: false,
      errors: [{ field: "model", reason: "Pick a Sonnet or Haiku model. Others need your OK first." }],
    });
    expect(library.save("builder", draft({ tools: ["Hack"] }))).toEqual({
      ok: false,
      errors: [{ field: "tools", reason: "Only known tools are allowed." }],
    });
    expect(library.save("builder", draft({ model: "claude-haiku-5-5", tools: ["Read"] })).ok).toBe(true);
  });

  it("restores only the words and keeps the current sharing and projects", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nTwo", shared: true, projects: ["Old"] }));
    library.save("builder", draft({ rules: "## Role\nThree", shared: false, projects: ["New"] }));
    library.restore("builder", 2);
    expect(library.effective("builder")).toMatchObject({
      shared: false,
      projects: ["New"],
      definition: { rules: "## Role\nTwo", version: 4 },
    });
  });

  it("holds at most 40 agents", () => {
    const { library } = setup();
    for (let i = 0; i < 39; i++)
      expect(library.create(`agent-${i}`, { ...draft(), name: `Agent ${i}` }).ok).toBe(true);
    expect(library.create("one-too-many", { ...draft(), name: "Extra" })).toEqual({
      ok: false,
      errors: [{ field: "agents", reason: "The library holds 40 agents at most." }],
    });
    expect(library.save("builder", draft({ rules: "## Role\nStill editable" })).ok).toBe(true);
  });

  it("refuses to accept a stored proposal that no longer reads as a draft", () => {
    const { book, library } = setup();
    book.setProposal("builder", '{"rules": 5}', 1);
    expect(library.accept("builder")).toEqual({
      ok: false,
      errors: [{ field: "proposal", reason: "There is no proposal waiting." }],
    });
    book.setProposal("builder", "{broken", 1);
    expect(library.proposals("builder")).toEqual([]);
  });
});

describe("AgentLibrary words the shared address uses", () => {
  it("refuses a bar in the name or short line and the address words index and address", () => {
    const { library } = setup();
    expect(library.save("builder", draft({ short: "Builds | fast." })).ok).toBe(false);
    for (const slug of ["index", "address"])
      expect(library.create(slug, { ...draft(), name: "Reserved" }).ok).toBe(false);
    expect(library.create("iOS-builder-ok", { ...draft(), name: "a|b" }).ok).toBe(false);
  });
});

describe("AgentLibrary cards and detail", () => {
  it("makes one card per agent with its version, mark and sharing, and nothing about the rules", () => {
    const { library } = setup();
    expect(library.cards()).toEqual([
      {
        slug: "builder",
        name: "builder",
        short: "Builds.",
        version: 1,
        mark: "Default",
        shared: true,
        recommended: 0,
        hasDefault: true,
        newerDefault: false,
        suggestions: 0,
      },
    ]);
    expect(JSON.stringify(library.cards())).not.toContain("You build");
  });

  it("says an agent has no shipped default when the owner made it", () => {
    const { library } = setup();
    library.create("mine", { ...draft(), name: "Mine" });
    expect(library.cards().find((c) => c.slug === "mine")?.hasDefault).toBe(false);
  });

  it("marks an edited agent, counts what it is recommended for and a waiting suggestion", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nYou build well.", projects: ["next-game", "hub"] }));
    library.propose("builder", draft({ rules: "## Role\nYou build best." }));
    expect(library.cards()[0]).toMatchObject({
      version: 2,
      mark: "Edited by you",
      recommended: 2,
      suggestions: 1,
    });
  });

  it("opens one agent with its words and when it was saved, or nothing for an unknown slug", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nYou build well." }));
    const detail = library.detail("builder");
    expect(detail).toMatchObject({
      slug: "builder",
      version: 2,
      description: "Builds things test first.",
      rules: "## Role\nYou build well.",
      model: "claude-sonnet-5-5",
      tools: ["Read"],
    });
    expect(typeof detail?.changedAt).toBe("number");
    expect(library.detail("nobody")).toBeUndefined();
  });
});

describe("AgentLibrary.createNamed", () => {
  it("makes the address word from the name and takes the next free one when it is taken", () => {
    const { library } = setup();
    expect(library.createNamed({ ...draft(), name: "iOS builder" })).toMatchObject({
      ok: true,
      version: 1,
      slug: "ios-builder",
    });
    expect(library.createNamed({ ...draft(), name: "iOS Builder" })).toMatchObject({
      ok: true,
      slug: "ios-builder-2",
    });
    expect(library.createNamed({ ...draft(), name: "builder" })).toMatchObject({
      ok: true,
      slug: "builder-2",
    });
  });

  it("refuses a name with no letters or digits, and never uses a reserved word", () => {
    const { library } = setup();
    expect(library.createNamed({ ...draft(), name: "???" })).toMatchObject({ ok: false });
    expect(library.createNamed({ ...draft(), name: "Index" })).toMatchObject({ ok: true, slug: "index-2" });
  });
});

describe("AgentLibrary.historyView and restore labels", () => {
  it("lists the newest versions first with the words, the source and the time", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nOne." }));
    library.save("builder", draft({ rules: "## Role\nTwo." }));
    const view = library.historyView("builder");
    expect(view.map((v) => [v.version, v.label])).toEqual([
      [3, "Edited by you"],
      [2, "Edited by you"],
      [1, "Default"],
    ]);
    expect(view[0]).toMatchObject({ short: "Builds.", rules: "## Role\nTwo." });
    expect(typeof view[0]?.changedAt).toBe("number");
  });

  it("says a restored version was restored from the version it took its words from", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nOne." }));
    library.save("builder", draft({ rules: "## Role\nTwo." }));
    expect(library.restore("builder", 2)).toMatchObject({ ok: true, version: 4 });
    expect(library.historyView("builder")[0]).toMatchObject({
      version: 4,
      label: "Restored from v2",
      rules: "## Role\nOne.",
    });
  });

  it("keeps only the newest twenty and says nothing for an unknown agent", () => {
    const { library } = setup();
    for (let n = 0; n < 24; n += 1) library.save("builder", draft({ rules: `## Role\nWords ${String(n)}.` }));
    expect(library.historyView("builder")).toHaveLength(20);
    expect(library.historyView("builder")[0]?.version).toBe(25);
    expect(library.historyView("nobody")).toEqual([]);
  });
});

describe("AgentLibrary.versions", () => {
  it("lists each agent's current version by its name, for rows that report a version", () => {
    const { library } = setup();
    expect(library.versions()).toEqual({ builder: 1 });
    library.save("builder", draft({ rules: "## Role\nYou build well." }));
    expect(library.versions()).toEqual({ builder: 2 });
  });

  it("sends only names and numbers, never rules or descriptions", () => {
    const { library } = setup();
    expect(JSON.stringify(library.versions())).not.toContain("build things");
  });
});

describe("AgentLibrary.save cannot name or create an agent (shared-agent-library)", () => {
  it("refuses a name on a save, so a shipped agent is not renamed", () => {
    const { library } = setup();
    const result = library.save("builder", draft({ name: "Renamed", rules: "## Role\nYou build well." }));
    expect(result).toMatchObject({ ok: false, errors: [{ field: "name" }] });
    expect(library.effective("builder")?.definition).toMatchObject({ name: shipped.name, version: 1 });
  });

  it("does not create an unknown agent from a save, so the limits and reserved words cannot be skipped", () => {
    const { library } = setup();
    const before = library.list().length;
    expect(library.save("index", draft({ name: "Index" }))).toMatchObject({ ok: false });
    expect(library.save("ghost", draft({ name: "Ghost" }))).toMatchObject({ ok: false });
    expect(library.save("ghost", draft())).toMatchObject({ ok: false });
    expect(library.list()).toHaveLength(before);
  });

  it("keeps the 40-agent limit and the reserved words on create", () => {
    const { library } = setup();
    for (let n = 0; library.list().length < 40; n += 1)
      expect(library.createNamed({ ...draft(), name: `Helper ${String(n)}` }).ok).toBe(true);
    expect(library.createNamed({ ...draft(), name: "One more" })).toMatchObject({
      ok: false,
      errors: [{ field: "agents" }],
    });
    expect(library.create("index", { ...draft(), name: "Index" })).toMatchObject({ ok: false });
  });
});

describe("AgentLibrary.save with the model (shared-agent-library)", () => {
  it("counts a model-only change as a change without raising the version", () => {
    const { library } = setup();
    const result = library.save("builder", draft({ model: "claude-haiku-5-5" }));
    expect(result).toMatchObject({ ok: true, version: 1, changed: true });
    expect(library.effective("builder")?.definition.model).toBe("claude-haiku-5-5");
  });

  it("keeps the agent's model on a words-only save that names none", () => {
    const { library } = setup();
    library.save("builder", draft({ model: "claude-haiku-5-5" }));
    library.save("builder", draft({ rules: "## Role\nYou build well." }));
    expect(library.effective("builder")?.definition.model).toBe("claude-haiku-5-5");
  });

  it("refuses a model that needs approval and unknown tools, in fixed words", () => {
    const { library } = setup();
    expect(library.save("builder", draft({ model: "claude-opus-5-6" }))).toMatchObject({
      ok: false,
      errors: [{ field: "model" }],
    });
    expect(library.save("builder", draft({ tools: ["Teleport"] }))).toMatchObject({
      ok: false,
      errors: [{ field: "tools" }],
    });
  });
});

describe("AgentLibrary history keeps the shipped words (shared-agent-library)", () => {
  it("lists the shipped version as the oldest entry after the first edit, labelled Default", () => {
    const { library } = setup();
    expect(library.historyView("builder").map((v) => [v.version, v.label])).toEqual([[1, "Default"]]);
    library.save("builder", draft({ rules: "## Role\nYou build well." }));
    const view = library.historyView("builder");
    expect(view.map((v) => [v.version, v.label])).toEqual([
      [2, "Edited by you"],
      [1, "Default"],
    ]);
    expect(view[1]?.rules).toBe(shipped.rules);
  });

  it("restores the shipped words as a new version", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nYou build well." }));
    expect(library.restore("builder", 1)).toMatchObject({ ok: true, version: 3, changed: true });
    expect(library.effective("builder")?.definition.rules).toBe(shipped.rules);
  });
});

describe("AgentLibrary records and adopt (sync, shared-agent-library)", () => {
  it("makes one record per agent, shipped ones with changedAt 0 until the owner edits them", () => {
    const { library } = setup();
    expect(library.records()).toMatchObject([{ slug: "builder", version: 1, changedAt: 0, shared: true }]);
    library.save("builder", draft({ rules: "## Role\nYou build well." }));
    const [record] = library.records();
    expect(record).toMatchObject({ slug: "builder", version: 2, rules: "## Role\nYou build well." });
    expect(record?.changedAt).toBeGreaterThan(0);
  });

  const incoming = (over: Record<string, unknown> = {}) => ({
    slug: "builder",
    name: "Builder",
    short: "Builds.",
    description: "Builds things test first.",
    rules: "## Role\nFrom the other computer.",
    version: 3,
    changedAt: 5_000,
    shared: true,
    projects: [] as string[],
    model: undefined,
    tools: [] as string[],
    ...over,
  });

  it("takes a newer version from another computer, keeps its time and tells the windows once", () => {
    const { library, events } = setup();
    expect(library.adopt(incoming())).toBe(true);
    expect(library.effective("builder")).toMatchObject({
      definition: { version: 3, rules: "## Role\nFrom the other computer." },
      changedAt: 5_000,
    });
    expect(events).toEqual([{ kind: "agent_library_changed" }]);
  });

  it("keeps a local edit when another computer saved the same next version, whichever one wins", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nMine." }));
    // The other computer also made version 2, with other words and a later time: its words win, mine stay in history.
    expect(library.adopt(incoming({ version: 2, changedAt: 9_999_999_999_999 }))).toBe(true);
    expect(library.effective("builder")?.definition).toMatchObject({
      version: 3,
      rules: "## Role\nFrom the other computer.",
    });
    const kept = library.historyView("builder").map((v) => [v.version, v.rules]);
    expect(kept).toContainEqual([2, "## Role\nMine."]);
  });

  it("settles a same-version clash the same way on both computers, even when the clocks are wrong", () => {
    const mine = setup().library;
    const theirs = setup().library;
    mine.save("builder", draft({ rules: "## Role\nA." }));
    theirs.save("builder", draft({ rules: "## Role\nB." }));
    const a = mine.records()[0] as LibraryRecord;
    const b = theirs.records()[0] as LibraryRecord;
    // Both saved at the same moment (the test clock is fixed), so only the words decide.
    expect(a.changedAt).toBe(b.changedAt);
    mine.adopt(b);
    theirs.adopt(a);
    const winner = (library: AgentLibrary) => library.effective("builder")?.definition.rules;
    expect(winner(mine)).toBe(winner(theirs));
  });

  it("ignores the same words arriving again, and stops at forty agents", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nMine." }));
    const [mineNow] = library.records();
    expect(library.adopt(mineNow)).toBe(false);
    for (let i = 0; i < 39; i += 1)
      expect(
        library.adopt(incoming({ slug: `agent-${String(i)}`, name: `Agent ${String(i)}`, version: 1 })),
      ).toBe(true);
    expect(library.adopt(incoming({ slug: "one-too-many", name: "One too many", version: 1 }))).toBe(false);
  });

  it("ignores an older or equal version, and a record for a reserved or invalid address", () => {
    const { library, events } = setup();
    library.save("builder", draft({ rules: "## Role\nMine." }));
    events.length = 0;
    expect(library.adopt(incoming({ version: 1 }))).toBe(false);
    expect(library.adopt(incoming({ version: 2, changedAt: 1 }))).toBe(false);
    expect(library.adopt(incoming({ slug: "index" }))).toBe(false);
    expect(library.effective("builder")?.definition.rules).toBe("## Role\nMine.");
    expect(events).toEqual([]);
  });

  it("takes an agent it has never seen, and carries its sharing and projects", () => {
    const { library } = setup();
    expect(
      library.adopt(incoming({ slug: "ios-builder", name: "iOS builder", shared: false, projects: ["hub"] })),
    ).toBe(true);
    expect(library.effective("ios-builder")).toMatchObject({ shared: false, projects: ["hub"] });
  });
});

describe("AgentLibrary.restore takes only the words (shared-agent-library)", () => {
  it("keeps the current model and tools when an older version is restored", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nOne." }));
    library.save("builder", draft({ model: "claude-haiku-5-5", tools: ["Read"] }));
    library.save("builder", draft({ rules: "## Role\nThree." }));
    expect(library.restore("builder", 2)).toMatchObject({ ok: true });
    const now = library.effective("builder")?.definition;
    expect(now).toMatchObject({ rules: "## Role\nOne.", model: "claude-haiku-5-5", tools: ["Read"] });
  });

  it("keeps the current name when the shipped words are restored", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nOne." }));
    library.restore("builder", 1);
    expect(library.effective("builder")?.definition.name).toBe(shipped.name);
  });
});

describe("AgentLibrary history when a shipped number meets an owner number (shared-agent-library)", () => {
  function withNewerShipped() {
    const book = SqliteVersionBook.open(join(mkdtempSync(join(tmpdir(), "library-")), "office.db"));
    let current = shipped;
    const library = new AgentLibrary({
      book,
      shipped: () => [current],
      publish: () => undefined,
      clock: () => 1000,
    });
    library.save("builder", draft({ rules: "## Role\nOwner two." }));
    // A later release ships its own version 2.
    current = { ...shipped, version: 2, rules: "## Role\nShipped two." };
    return library;
  }

  it("still lists the shipped words, after the owner's version with the same number", () => {
    const view = withNewerShipped().historyView("builder");
    expect(view.map((v) => [v.version, v.label, v.shipped === true])).toEqual([
      [2, "Edited by you", false],
      [2, "Default", true],
    ]);
    expect(view[1]?.rules).toBe("## Role\nShipped two.");
  });

  it("restores the shipped words by asking for the shipped entry, not the owner's", () => {
    const library = withNewerShipped();
    expect(library.restore("builder", 2, true)).toMatchObject({ ok: true });
    expect(library.effective("builder")?.definition.rules).toBe("## Role\nShipped two.");
    const other = withNewerShipped();
    expect(other.restore("builder", 2)).toMatchObject({ ok: true });
    expect(other.effective("builder")?.definition.rules).toBe("## Role\nOwner two.");
  });
});

describe("AgentLibrary.suggest (the retrospective's one door)", () => {
  it("stores a proposal built from the current version, with the before and after words", () => {
    const { library, events } = setup();
    expect(library.suggest("builder", { rules: "## Role\nYou build and re-read." })).toMatchObject({
      ok: true,
    });
    expect(library.effective("builder")?.definition.version).toBe(1);
    expect(library.proposalView("builder")).toEqual({
      slug: "builder",
      nextVersion: 2,
      before: "## Role\nYou build.",
      after: "## Role\nYou build and re-read.",
      note: "Tools and model stay the same.",
    });
    expect(events).toContainEqual({ kind: "agent_library_changed" });
  });

  it("does not offer a suggestion that would change the model or tools", () => {
    const { library } = setup();
    const result = library.suggest("builder", { rules: "## Role\nNew", tools: ["Read", "Bash"] });
    expect(result).toMatchObject({ ok: false });
    expect(library.proposals("builder")).toHaveLength(0);
  });

  it("does not offer a suggestion that changes nothing, and refuses an unknown agent", () => {
    const { library } = setup();
    expect(library.suggest("builder", { rules: "## Role\nYou build." }).ok).toBe(false);
    expect(library.suggest("nobody", { rules: "## Role\nNew" }).ok).toBe(false);
  });

  it("a stored proposal that names other tools can never widen the agent when accepted", () => {
    const { library } = setup();
    library.propose(
      "builder",
      draft({ rules: "## Role\nNew", tools: ["Read", "Bash"], model: "claude-haiku-5-5" }),
    );
    expect(library.accept("builder")).toMatchObject({ ok: true });
    expect(library.effective("builder")?.definition).toMatchObject({
      tools: ["Read"],
      model: "claude-sonnet-5-5",
    });
  });

  it("Not now clears the proposal and leaves the library as it was", () => {
    const { library } = setup();
    library.suggest("builder", { rules: "## Role\nNew" });
    expect(library.decline("builder")).toEqual({ ok: true });
    expect(library.proposals("builder")).toHaveLength(0);
    expect(library.effective("builder")?.definition.version).toBe(1);
    expect(library.proposalView("builder")).toBeUndefined();
  });
});

describe("AgentLibrary.helperFiles (local helpers)", () => {
  it("renders one file per agent with its words and version, readable as the same agent", () => {
    const { library } = setup();
    library.save("builder", draft({ rules: "## Role\nYou build well." }));
    const { files, skipped } = library.helperFiles();
    expect(skipped).toBe(0);
    expect(files).toHaveLength(1);
    expect(files[0]?.name).toBe("builder.md");
    expect(files[0]?.text).toContain("version: 2");
    expect(files[0]?.text).toContain("You build well.");
  });
});
