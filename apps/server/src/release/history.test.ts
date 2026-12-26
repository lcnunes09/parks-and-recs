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

  it("keeps the thread that asked for a publish, as an id only (finish-release-row-when-published)", () => {
    const history = ReleaseHistory.open(new Database(":memory:"), () => 1);
    history.add({ action: "publish", repo: "o/r", version: "v1", result: "published", thread: "s-1" });
    history.add({ action: "publish", repo: "o/r", version: "v2", result: "published" });
    const [local, asked] = history.list();
    expect(asked?.thread).toBe("s-1");
    expect(local?.thread).toBeUndefined();
  });

  it("opens a history made before the thread column existed and reads its rows as having no thread", () => {
    const db = new Database(":memory:");
    db.exec(`CREATE TABLE release_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, action TEXT NOT NULL, repo TEXT NOT NULL,
      version TEXT, sha TEXT, approval TEXT, result TEXT NOT NULL, reason TEXT, link TEXT, askedAt INTEGER)`);
    db.prepare(
      "INSERT INTO release_history (at, action, repo, version, result) VALUES (1, 'publish', 'o/r', 'v0.17.0', 'published')",
    ).run();
    const history = ReleaseHistory.open(db, () => 2);
    expect(history.list()[0]).toMatchObject({ version: "v0.17.0", result: "published" });
    expect(history.list()[0]?.thread).toBeUndefined();
    expect(history.published()).toEqual([{ repo: "o/r", version: "v0.17.0", at: 1 }]);
  });

  it("lists only what was really published, oldest first, with the asker and the link when there are some", () => {
    let time = 0;
    const history = ReleaseHistory.open(new Database(":memory:"), () => ++time);
    history.add({ action: "publish", repo: "o/r", version: "v1", result: "drafted", link: "d" });
    history.add({ action: "publish", repo: "o/r", version: "v2", result: "stopped", reason: "x" });
    history.add({ action: "publish", repo: "o/r", version: "v3", result: "refused", reason: "x" });
    history.add({ action: "inspect", repo: "o/r", result: "ok" });
    history.add({
      action: "publish",
      repo: "o/r",
      version: "v4",
      result: "published",
      link: "l",
      thread: "t",
    });
    expect(history.published()).toEqual([{ repo: "o/r", version: "v4", at: 5, link: "l", thread: "t" }]);
  });

  it("keeps one line for a card that left: the word, the version it points to, and the old stop reason", () => {
    const history = ReleaseHistory.open(new Database(":memory:"), () => 1);
    history.add({
      action: "publish",
      repo: "o/r",
      version: "v0.23.1",
      result: "replaced",
      byVersion: "v0.23.2",
      reason: "Checks failed",
    });
    history.add({
      action: "publish",
      repo: "o/r",
      version: "v0.23.0",
      result: "superseded",
      byVersion: "v0.23.2",
    });
    history.add({ action: "publish", repo: "o/r", version: "v0.24.0", result: "expired" });
    const [expired, superseded, replaced] = history.list();
    expect(replaced).toMatchObject({ result: "replaced", byVersion: "v0.23.2", reason: "Checks failed" });
    expect(superseded).toMatchObject({ result: "superseded", byVersion: "v0.23.2" });
    expect(expired).toMatchObject({ result: "expired", version: "v0.24.0" });
    expect(expired?.byVersion).toBeUndefined();
  });

  it("never counts a closed card as a release that went out", () => {
    const history = ReleaseHistory.open(new Database(":memory:"), () => 1);
    history.add({ action: "publish", repo: "o/r", version: "v1", result: "replaced", byVersion: "v2" });
    history.add({ action: "publish", repo: "o/r", version: "v1", result: "superseded", byVersion: "v2" });
    history.add({ action: "publish", repo: "o/r", version: "v1", result: "expired" });
    expect(history.published()).toEqual([]);
  });

  it("opens a history made before the byVersion column existed", () => {
    const db = new Database(":memory:");
    db.exec(`CREATE TABLE release_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, action TEXT NOT NULL, repo TEXT NOT NULL,
      version TEXT, sha TEXT, approval TEXT, result TEXT NOT NULL, reason TEXT, link TEXT, askedAt INTEGER, thread TEXT)`);
    const history = ReleaseHistory.open(db, () => 2);
    history.add({ action: "publish", repo: "o/r", version: "v1", result: "superseded", byVersion: "v2" });
    expect(history.list()[0]).toMatchObject({ byVersion: "v2" });
  });
});
