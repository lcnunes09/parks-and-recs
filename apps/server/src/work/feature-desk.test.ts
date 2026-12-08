import type { FeatureView } from "@parks-and-recs/core";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FeatureDesk } from "./feature-desk.ts";
import { SqliteFeatureBook } from "./sqlite-feature-book.ts";

const waitingSpec: FeatureView = {
  project: "parks-and-recs",
  name: "x",
  stage: "spec",
  steps: [],
  working: [],
  waiting: "spec",
  lastSeenAt: 0,
};

function setup(view: readonly FeatureView[] = [waitingSpec], known: readonly string[] = ["thread-1"]) {
  const book = SqliteFeatureBook.open(":memory:");
  let changes = 0;
  const desk = new FeatureDesk({
    book,
    view: () => view,
    now: () => 1_000,
    hasThread: (sessionId) => known.includes(sessionId),
    changed: () => {
      changes += 1;
    },
  });
  return { book, desk, changes: () => changes };
}

describe("FeatureDesk", () => {
  it("records an approval for a stage that waits for the owner, and tells the office", () => {
    const { desk, book, changes } = setup();
    expect(desk.approve("parks-and-recs", "x", "spec")).toBe(true);
    expect(book.approvals()).toEqual([{ project: "parks-and-recs", feature: "x", stage: "spec", at: 1_000 }]);
    expect(changes()).toBe(1);
  });

  it("ignores a tap for a stage that is not waiting, or a feature that does not exist", () => {
    const { desk, book, changes } = setup();
    expect(desk.approve("parks-and-recs", "x", "build")).toBe(false);
    expect(desk.approve("parks-and-recs", "nope", "spec")).toBe(false);
    expect(desk.approve("other", "x", "spec")).toBe(false);
    expect(book.approvals()).toEqual([]);
    expect(changes()).toBe(0);
  });

  it("keeps a name for a thread, and forgets it when asked", () => {
    const { desk } = setup();
    desk.name("mail-thread", "inbox-zero");
    expect(desk.names().get("mail-thread")).toBe("inbox-zero");
    desk.name("mail-thread", undefined);
    expect(desk.names().has("mail-thread")).toBe(false);
  });

  it("remembers approvals and names across a restart (same database file)", () => {
    const path = join(mkdtempSync(join(tmpdir(), "features-")), "office.db");
    const first = SqliteFeatureBook.open(path);
    first.approve({ project: "p", feature: "f", stage: "spec", at: 5 });
    first.name("s1", "f", 5);
    first.close();
    const again = SqliteFeatureBook.open(path);
    expect(again.approvals()).toHaveLength(1);
    expect(again.names().get("s1")).toBe("f");
  });

  it("keeps the role you chose for a thread that has none, and tells the office", () => {
    const { desk, changes } = setup();
    expect(desk.chooseRole("thread-1", "reviewer")).toBe(true);
    expect(desk.roles().get("thread-1")).toBe("reviewer");
    expect(changes()).toBe(1);
  });

  it("refuses a role that is not on the closed list, and a thread the office does not know", () => {
    const { desk, changes } = setup();
    expect(desk.chooseRole("thread-1", "plumber")).toBe(false);
    expect(desk.chooseRole("other", "reviewer")).toBe(false);
    expect(desk.roles().size).toBe(0);
    expect(changes()).toBe(0);
  });

  it("remembers a chosen role across a restart (same database file)", () => {
    const path = join(mkdtempSync(join(tmpdir(), "roles-")), "office.db");
    const first = SqliteFeatureBook.open(path);
    first.chooseRole("s1", "builder", 5);
    first.close();
    expect(SqliteFeatureBook.open(path).roles().get("s1")).toBe("builder");
  });
});
