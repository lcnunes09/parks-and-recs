import { describe, expect, it } from "vitest";
import { decideAsk, type AskFacts } from "./ask-checks.ts";

const NOW = Date.parse("2026-12-20T12:00:00Z");
const HOUR = 60 * 60 * 1_000;

const facts = (change: Partial<AskFacts> = {}): AskFacts => ({
  request: { repo: "owner/project", sessionId: "s-1", role: "release keeper" },
  askedAt: NOW - HOUR,
  now: NOW,
  connected: () => true,
  thread: () => ({ project: "project", role: "release-keeper", lastEventAt: NOW - HOUR }),
  notNow: () => false,
  openCard: () => undefined,
  ...change,
});

describe("decideAsk (the checks, in order)", () => {
  it("opens a card for a good request from a known Release keeper thread", () => {
    expect(decideAsk(facts())).toEqual({ kind: "open" });
  });

  it("lets a request with a version through when the version was not declined", () => {
    const request = { repo: "owner/project", sessionId: "s-1", role: "release keeper", version: "v1.0.0" };
    expect(decideAsk(facts({ request }))).toEqual({ kind: "open" });
  });

  it("expires a request older than a day, before any other check", () => {
    const outcome = decideAsk(facts({ askedAt: NOW - 25 * HOUR, connected: () => false }));
    expect(outcome).toEqual({ kind: "expired" });
  });

  it("refuses a project that is not connected", () => {
    expect(decideAsk(facts({ connected: () => false }))).toEqual({
      kind: "refused",
      reason: "this project is not connected",
    });
  });

  it("holds a request from a thread the office never heard from", () => {
    expect(decideAsk(facts({ thread: () => undefined }))).toMatchObject({ kind: "held" });
  });

  it("holds a thread last heard from more than a day ago", () => {
    const old = () => ({ project: "project", role: "release-keeper", lastEventAt: NOW - 25 * HOUR });
    expect(decideAsk(facts({ thread: old }))).toMatchObject({ kind: "held" });
  });

  it("holds a thread whose reported project differs from the request", () => {
    const other = () => ({ project: "another", role: "release-keeper", lastEventAt: NOW - HOUR });
    expect(decideAsk(facts({ thread: other }))).toMatchObject({ kind: "held" });
  });

  it("holds a thread whose reported role is not the Release keeper, whatever it claims", () => {
    const builder = () => ({ project: "project", role: "builder", lastEventAt: NOW - HOUR });
    expect(decideAsk(facts({ thread: builder }))).toMatchObject({ kind: "held" });
    const none = () => ({ project: "project", lastEventAt: NOW - HOUR });
    expect(decideAsk(facts({ thread: none }))).toMatchObject({ kind: "held" });
  });

  it("holds a request that claims a role other than the Release keeper", () => {
    const request = { repo: "owner/project", sessionId: "s-1", role: "builder" };
    expect(decideAsk(facts({ request }))).toMatchObject({ kind: "held" });
  });

  it("compares the project name without caring about capital letters", () => {
    const thread = () => ({ project: "Project", role: "release-keeper", lastEventAt: NOW - HOUR });
    expect(decideAsk(facts({ thread }))).toEqual({ kind: "open" });
  });

  it("does not ask again for a version the owner said not now to", () => {
    const request = { repo: "owner/project", sessionId: "s-1", role: "release keeper", version: "v1.0.0" };
    const outcome = decideAsk(
      facts({ request, notNow: (repo, version) => version === "v1.0.0" && repo === "owner/project" }),
    );
    expect(outcome).toEqual({ kind: "not-now", reason: "the owner said not now to this version" });
  });

  it("points at the card already open for the project instead of opening a second", () => {
    expect(decideAsk(facts({ openCard: () => "entry-9" }))).toEqual({
      kind: "already-open",
      entryId: "entry-9",
    });
  });

  it("holds an unknown asker before it looks at not-now or open cards", () => {
    const outcome = decideAsk(
      facts({ thread: () => undefined, openCard: () => "entry-9", notNow: () => true }),
    );
    expect(outcome.kind).toBe("held");
  });
});
