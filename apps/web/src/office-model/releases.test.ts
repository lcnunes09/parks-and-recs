import { describe, expect, it } from "vitest";
import { cardKind, NO_RELEASES, parseReleasesView, releaseNeedsYou, type ReleaseEntry } from "./releases.ts";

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
    const view = { open: [entry()], held: [], done: [], history: [] };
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
    });
    expect(view?.open).toHaveLength(1);
  });

  it("cuts very long text so a card can never be a document", () => {
    const view = parseReleasesView({
      open: [entry({ notes: "x".repeat(30_000) })],
      held: [],
      done: [],
      history: [],
    });
    expect(view?.open[0]?.notes.length).toBeLessThanOrEqual(20_000);
  });

  it("starts with nothing", () => {
    expect(NO_RELEASES).toEqual({ open: [], held: [], done: [], history: [] });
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
    };
    expect(releaseNeedsYou(view).map((e) => e.id)).toEqual(["r1", "r2"]);
  });
});
