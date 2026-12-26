import { describe, expect, it } from "vitest";
import {
  cardKind,
  NO_RELEASES,
  parseReleasesView,
  boardFlags,
  releaseHistory,
  releaseNeedsYou,
  releaseProjects,
  type ReleaseEntry,
} from "./releases.ts";

const entry = (change: Partial<ReleaseEntry> = {}): ReleaseEntry => ({
  id: "r1",
  repo: "o/parks-and-recs",
  version: "v0.17.0",
  sha: "4f2a9c1".padEnd(40, "0"),
  notes: "New\n- A thing",
  state: "ready",
  checks: [{ id: "main-green", ok: true, reason: "The main line passes its required checks." }],
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
  ...change,
});

describe("reading the releases the office sends", () => {
  it("keeps a well-formed view", () => {
    const view = {
      open: [entry()],
      held: [],
      done: [],
      history: [],
      projects: [],
      asked: [],
      askedDropped: 0,
      refusedToday: 0,
      latest: {},
      connecting: [],
    };
    expect(parseReleasesView(view)).toEqual(view);
  });

  it("drops anything that is not the expected shape", () => {
    expect(parseReleasesView(null)).toBeUndefined();
    expect(parseReleasesView({ open: "x" })).toBeUndefined();
    const view = parseReleasesView({
      open: [entry(), { id: 3 }, entry({ state: "weird" as never })],
      held: [],
      done: [],
      history: [],
      projects: [],
    });
    expect(view?.open).toHaveLength(1);
  });

  it("cuts very long text so a card can never be a document", () => {
    const view = parseReleasesView({
      open: [entry({ notes: "x".repeat(30_000) })],
      held: [],
      done: [],
      history: [],
      projects: [],
    });
    expect(view?.open[0]?.notes.length).toBeLessThanOrEqual(20_000);
  });

  it("starts with nothing", () => {
    expect(NO_RELEASES).toEqual({
      open: [],
      held: [],
      done: [],
      history: [],
      projects: [],
      asked: [],
      askedDropped: 0,
      refusedToday: 0,
      latest: {},
      connecting: [],
    });
  });
});

describe("which card a release shows", () => {
  it("ready, stopped, not connected and done", () => {
    expect(cardKind(entry())).toBe("ready");
    expect(
      cardKind(entry({ state: "stopped", checks: [{ id: "main-green", ok: false, reason: "red" }] })),
    ).toBe("stopped");
    expect(
      cardKind(entry({ state: "stopped", checks: [{ id: "connected", ok: false, reason: "no" }] })),
    ).toBe("not-connected");
    expect(cardKind(entry({ state: "done", link: "https://x" }))).toBe("done");
  });

  it("a stopped release with no checks (the project could not be read) is stopped", () => {
    expect(cardKind(entry({ state: "stopped", checks: [], reason: "GitHub did not answer." }))).toBe(
      "stopped",
    );
  });
});

describe("which releases need you", () => {
  it("the ready and stopped ones, not the held or done", () => {
    const view = {
      open: [entry(), entry({ id: "r2", state: "stopped" })],
      held: [entry({ id: "r3", state: "held" })],
      done: [entry({ id: "r4", state: "done" })],
      history: [],
      projects: [],
      asked: [],
      askedDropped: 0,
      refusedToday: 0,
      latest: {},
      connecting: [],
    };
    expect(releaseNeedsYou(view).map((e) => e.id)).toEqual(["r1", "r2"]);
  });
});

describe("the connect cards in the view (rosa-connect-new-repos)", () => {
  it("reads them from the office's view and drops anything odd", () => {
    const base = { open: [], held: [], done: [] };
    const view = parseReleasesView({
      ...base,
      connecting: [
        { repo: "o/new", kind: "waiting", checkedAt: 5, missing: "not-installed", installed: "missing" },
        { repo: "../x", kind: "waiting", checkedAt: 5 },
      ],
    });
    expect(view?.connecting.map((c) => c.repo)).toEqual(["o/new"]);
    expect(parseReleasesView(base)?.connecting).toEqual([]);
  });
});

describe("each project Rosa may release, for the Control tower (spec: The office shows what Rosa is doing)", () => {
  const history = (change: Record<string, unknown>) => ({
    at: 1_000,
    action: "publish",
    repo: "o/parks-and-recs",
    result: "published",
    ...change,
  });

  it("lists every project on her list, even before she has looked at it", () => {
    const rows = releaseProjects({ ...NO_RELEASES, projects: ["o/parks-and-recs"] });
    expect(rows).toEqual([
      {
        repo: "o/parks-and-recs",
        connected: "unknown",
        mainLine: "unknown",
        held: [],
      },
    ]);
  });

  it("reads connection and the main line from her latest card for the project", () => {
    const view = {
      ...NO_RELEASES,
      projects: ["o/parks-and-recs"],
      open: [
        entry({
          checks: [
            { id: "connected", ok: true, reason: "" },
            { id: "main-green", ok: false, reason: "red" },
          ],
        }),
      ],
    };
    expect(releaseProjects(view)[0]).toMatchObject({ connected: "yes", mainLine: "failing" });
  });

  it("a failed connection check shows not connected", () => {
    const view = {
      ...NO_RELEASES,
      projects: ["o/parks-and-recs"],
      open: [entry({ state: "stopped", checks: [{ id: "connected", ok: false, reason: "no rule" }] })],
    };
    expect(releaseProjects(view)[0]).toMatchObject({ connected: "no", missing: "no rule" });
  });

  it("a good look in the history counts as connected when no card is open", () => {
    const view = {
      ...NO_RELEASES,
      projects: ["o/parks-and-recs"],
      history: [history({ action: "inspect", result: "ok" })],
    };
    expect(releaseProjects(view)[0]).toMatchObject({ connected: "yes" });
  });

  it("shows the last release with who approved it, and the notes she is holding", () => {
    const view = {
      ...NO_RELEASES,
      projects: ["o/parks-and-recs"],
      held: [entry({ id: "h", state: "held", version: "v0.17.0" })],
      history: [
        history({ at: 3_000, action: "inspect", result: "ok" }),
        history({
          at: 2_000,
          version: "v0.16.1",
          approval: "card",
          link: "https://github.com/o/p/releases/tag/v0.16.1",
        }),
        history({ at: 1_000, version: "v0.16.0", approval: "thread" }),
      ],
    };
    expect(releaseProjects(view)[0]).toMatchObject({
      last: {
        version: "v0.16.1",
        at: 2_000,
        approval: "card",
        link: "https://github.com/o/p/releases/tag/v0.16.1",
      },
      held: ["v0.17.0"],
    });
  });

  it("the history list keeps only releases and holds no notes", () => {
    const view = {
      ...NO_RELEASES,
      history: [
        history({ at: 3_000, action: "inspect", result: "ok" }),
        history({ at: 2_000, version: "v0.16.1", approval: "card" }),
      ],
    };
    expect(releaseHistory(view)).toEqual([
      { at: 2_000, repo: "o/parks-and-recs", version: "v0.16.1", approval: "card" },
    ]);
  });
});

describe("the flags on Rosa's cork board (spec: The office shows what Rosa is doing)", () => {
  it("a project with a ready release waits for you, a stopped one is grey, a held one is held", () => {
    const view = {
      ...NO_RELEASES,
      projects: ["o/parks-and-recs", "o/lakeshore-app", "o/third"],
      open: [entry(), entry({ id: "r9", repo: "o/lakeshore-app", state: "stopped", checks: [] })],
      held: [entry({ id: "r8", repo: "o/third", state: "held" })],
    };
    expect(boardFlags(view)).toEqual([
      { repo: "o/parks-and-recs", kind: "waiting" },
      { repo: "o/lakeshore-app", kind: "stopped" },
      { repo: "o/third", kind: "held" },
    ]);
  });

  it("a project whose last release is out and nothing else waits shows a green flag; a project never released shows none", () => {
    const view = {
      ...NO_RELEASES,
      projects: ["o/parks-and-recs", "o/new-one"],
      history: [
        {
          at: 1,
          action: "publish",
          repo: "o/parks-and-recs",
          version: "v1.0.0",
          approval: "card",
          result: "published",
        },
      ],
    };
    expect(boardFlags(view)).toEqual([{ repo: "o/parks-and-recs", kind: "done" }]);
  });

  it("waiting beats everything else when a project has several", () => {
    const view = {
      ...NO_RELEASES,
      projects: ["o/parks-and-recs"],
      open: [entry({ state: "stopped", checks: [] }), entry({ id: "r2" })],
      held: [entry({ id: "r3", state: "held" })],
    };
    expect(boardFlags(view)).toEqual([{ repo: "o/parks-and-recs", kind: "waiting" }]);
  });
});

describe("what waits on you does not include requests the office did not recognise", () => {
  it("counts only the cards, whatever is held or refused", () => {
    const held = {
      id: "a",
      repo: "o/r",
      thread: "7f3a91",
      role: "release keeper",
      at: 1,
      reason: { code: "never-heard" as const },
    };
    const quiet = { ...NO_RELEASES, open: [entry()] };
    const noisy = { ...quiet, asked: [held, { ...held, id: "b" }], askedDropped: 4, refusedToday: 9 };
    expect(releaseNeedsYou(noisy)).toEqual(releaseNeedsYou(quiet));
    expect(boardFlags(noisy)).toEqual(boardFlags(quiet));
  });

  describe("the install status", () => {
    const install = {
      tag: "v0.17.0",
      status: "building",
      publishedAt: 5,
      watching: true,
      busy: false,
      buildUrl: "https://github.com/o/r/actions",
    };
    const base = {
      open: [],
      held: [],
      history: [],
      projects: [],
      asked: [],
      askedDropped: 0,
      refusedToday: 0,
    };

    it("keeps the install block on a done card and the project's block for the table", () => {
      const done = { ...entry({ state: "done" }), install };
      const view = parseReleasesView({
        ...base,
        done: [done],
        installs: { "o/parks-and-recs": install },
        computerName: "Home-PC",
      });
      expect(view?.done[0]?.install).toEqual(install);
      expect(view?.installs?.["o/parks-and-recs"]).toEqual(install);
      expect(view?.computerName).toBe("Home-PC");
    });

    it("drops a block that is not the exact shape, and a computer name that is not a plain name", () => {
      const view = parseReleasesView({
        ...base,
        done: [{ ...entry({ state: "done" }), install: { ...install, status: "boom" } }],
        installs: { "not a repo": install, "o/r": { ...install, tag: "nope" } },
        computerName: "<script>x</script>",
      });
      expect(view?.done[0]).not.toHaveProperty("install");
      expect(view?.installs).toBeUndefined();
      expect(view?.computerName).toBeUndefined();
    });

    it("the install status never makes a release need you", () => {
      const done = { ...entry({ state: "done" }), install: { ...install, status: "missing" } };
      const view = parseReleasesView({ ...base, done: [done], installs: { "o/parks-and-recs": install } });
      expect(releaseNeedsYou(view as NonNullable<typeof view>)).toEqual([]);
    });
  });
});
