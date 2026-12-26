import { describe, expect, it } from "vitest";
import { decideAsk, type AskFacts } from "./ask-checks.ts";
import { refusalWords } from "./connection-pieces.ts";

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
      missing: "not-connected",
      reason: refusalWords("not-connected"),
    });
  });

  it("refuses with the piece that is missing, in plain words, when the office read one", () => {
    const outcome = decideAsk(facts({ connected: () => false, missingPiece: () => "not-installed" }));
    expect(outcome).toEqual({
      kind: "refused",
      missing: "not-installed",
      reason: refusalWords("not-installed"),
    });
  });

  it("refuses a listed project whose main-line rule is missing", () => {
    const outcome = decideAsk(facts({ connected: () => true, missingPiece: () => "no-rule" }));
    expect(outcome).toMatchObject({ kind: "refused", missing: "no-rule" });
  });

  it("holds a request from a thread the office never heard from (reason: never heard)", () => {
    expect(decideAsk(facts({ thread: () => undefined }))).toEqual({
      kind: "held",
      reason: { code: "never-heard" },
    });
  });

  it("holds a thread last heard from more than a day ago (reason: never heard)", () => {
    const old = () => ({ project: "project", role: "release-keeper", lastEventAt: NOW - 25 * HOUR });
    expect(decideAsk(facts({ thread: old }))).toEqual({ kind: "held", reason: { code: "never-heard" } });
  });

  it("holds a thread whose reported project differs from the request (reason: another project)", () => {
    const other = () => ({ project: "another", role: "release-keeper", lastEventAt: NOW - HOUR });
    expect(decideAsk(facts({ thread: other }))).toEqual({
      kind: "held",
      reason: { code: "project-differs" },
    });
  });

  it("holds a thread whose reported role is not the Release keeper and names the role it reported", () => {
    const builder = () => ({ project: "project", role: "builder", lastEventAt: NOW - HOUR });
    expect(decideAsk(facts({ thread: builder }))).toEqual({
      kind: "held",
      reason: { code: "role-differs", reported: "builder" },
    });
    const none = () => ({ project: "project", lastEventAt: NOW - HOUR });
    expect(decideAsk(facts({ thread: none }))).toEqual({ kind: "held", reason: { code: "role-differs" } });
  });

  it("holds a request that claims a role other than the Release keeper (reason: role differs)", () => {
    const request = { repo: "owner/project", sessionId: "s-1", role: "builder" };
    expect(decideAsk(facts({ request }))).toMatchObject({ kind: "held", reason: { code: "role-differs" } });
  });

  it("never gives a reason outside the three codes", () => {
    const codes = new Set(["never-heard", "role-differs", "project-differs"]);
    const threads = [
      undefined,
      { project: "project", role: "builder", lastEventAt: NOW - HOUR },
      { project: "other", role: "release-keeper", lastEventAt: NOW - HOUR },
      { project: "project", lastEventAt: NOW - 30 * HOUR },
    ];
    for (const thread of threads) {
      const outcome = decideAsk(facts({ thread: () => thread }));
      expect(outcome.kind).toBe("held");
      if (outcome.kind === "held") expect(codes.has(outcome.reason.code)).toBe(true);
    }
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
