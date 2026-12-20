import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { ReleaseHistory } from "./history.ts";

describe("release history (spec: every action is written to a history)", () => {
  it("keeps when, which project, which version, who approved, and the result, newest first", () => {
    let time = 0;
    const history = ReleaseHistory.open(new Database(":memory:"), () => ++time);
    history.add({ action: "inspect", repo: "o/r", result: "ok" });
    history.add({
      action: "publish",
      repo: "o/r",
      version: "v1.1.0",
      sha: "a",
      approval: "card",
      result: "published",
      link: "https://x",
    });
    const [latest, first] = history.list();
    expect(latest).toMatchObject({ at: 2, version: "v1.1.0", approval: "card", link: "https://x" });
    expect(first).toMatchObject({ at: 1, action: "inspect" });
  });

  it("cuts a long reason so a history row can never carry a document", () => {
    const history = ReleaseHistory.open(new Database(":memory:"), () => 1);
    history.add({ action: "publish", repo: "o/r", result: "stopped", reason: "x".repeat(2000) });
    expect(history.list()[0]?.reason?.length).toBeLessThanOrEqual(300);
  });

  it("keeps a line for a request that expired or was dismissed, with when it was asked", () => {
    const history = ReleaseHistory.open(new Database(":memory:"), () => 50);
    history.add({ action: "request", repo: "o/r", result: "expired", askedAt: 7 });
    history.add({
      action: "request",
      repo: "o/r",
      version: "v1.2.0",
      result: "dismissed",
      reason: "claimed Release keeper · thread 7f3a91",
      askedAt: 9,
    });
    const [dismissed, expired] = history.list();
    expect(dismissed).toMatchObject({
      action: "request",
      result: "dismissed",
      askedAt: 9,
      version: "v1.2.0",
    });
    expect(expired).toMatchObject({ result: "expired", askedAt: 7 });
  });

  it("opens a history made before request lines existed", () => {
    const db = new Database(":memory:");
    db.exec(`CREATE TABLE release_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, action TEXT NOT NULL, repo TEXT NOT NULL,
      version TEXT, sha TEXT, approval TEXT, result TEXT NOT NULL, reason TEXT, link TEXT)`);
    const history = ReleaseHistory.open(db, () => 1);
    history.add({ action: "request", repo: "o/r", result: "expired", askedAt: 3 });
    expect(history.list()[0]).toMatchObject({ askedAt: 3 });
  });
});
