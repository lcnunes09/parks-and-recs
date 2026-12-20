import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { Mailbox } from "./mailbox.ts";
import { SqlShelf, type Sql } from "./sql-shelf.ts";

/**
 * Cloudflare's free plan counts every row SQLite looks at (5 million a day). This SQL records every statement that
 * would read a whole table, so a test can say "no release request statement scans the table" (tasks 1.2 and 4.2).
 */
function watchedSql(): { sql: Sql; scans: string[] } {
  const db = new DatabaseSync(":memory:");
  const scans: string[] = [];
  const sql: Sql = {
    exec: (query: string, ...bindings: unknown[]) => {
      const args = bindings as SQLInputValue[];
      for (const step of db.prepare(`EXPLAIN QUERY PLAN ${query}`).all(...args) as { detail: string }[])
        if (/^SCAN release_requests\b/.test(step.detail)) scans.push(`${query} :: ${step.detail}`);
      const statement = db.prepare(query);
      const rows = /^\s*select/i.test(query)
        ? (statement.all(...args) as Record<string, unknown>[])
        : (statement.run(...args), []);
      return { toArray: () => rows };
    },
  };
  return { sql, scans };
}

const request = (repo: string) => ({ repo, sessionId: "abc-1", role: "release keeper" });

describe("release requests on SQLite (the deployed relay's storage)", () => {
  it("never reads the whole table to ask, answer, list or read a status", () => {
    const watched = watchedSql();
    let now = Date.parse("2026-12-20T10:00:00Z");
    const mailbox = new Mailbox({ shelf: new SqlShelf(watched.sql), now: () => now });

    const first = mailbox.askRelease(request("owner/a"));
    now += 1_000;
    mailbox.askRelease(request("owner/a"));
    mailbox.askRelease(request("owner/b"));
    if (first.result === "taken") mailbox.releaseRequestStatus(first.id);
    mailbox.releaseRequestsAfter(0);
    const ids = mailbox.releaseRequestsAfter(0).map((row) => row.id);
    mailbox.answerReleaseRequest(ids[2] ?? "", "held", {});

    expect(watched.scans).toEqual([]);
  });

  it("keeps the request after a restart (a new shelf over the same storage) and numbers keep going up", () => {
    const db = new DatabaseSync(":memory:");
    const sql: Sql = {
      exec: (query: string, ...bindings: unknown[]) => {
        const statement = db.prepare(query);
        const rows = /^\s*select/i.test(query)
          ? (statement.all(...(bindings as SQLInputValue[])) as Record<string, unknown>[])
          : (statement.run(...(bindings as SQLInputValue[])), []);
        return { toArray: () => rows };
      },
    };
    const now = () => Date.parse("2026-12-20T10:00:00Z");
    new Mailbox({ shelf: new SqlShelf(sql), now }).askRelease(request("owner/a"));

    const restarted = new Mailbox({ shelf: new SqlShelf(sql), now });
    restarted.askRelease(request("owner/b"));

    expect(restarted.releaseRequestsAfter(0).map((row) => row.seq)).toEqual([1, 2]);
  });

  it("drops requests a week old on the next write", () => {
    const watched = watchedSql();
    let now = Date.parse("2026-12-20T10:00:00Z");
    const mailbox = new Mailbox({ shelf: new SqlShelf(watched.sql), now: () => now });
    mailbox.askRelease(request("owner/a"));
    now += 8 * 24 * 60 * 60 * 1_000;
    mailbox.askRelease(request("owner/b"));

    expect(mailbox.releaseRequestsAfter(0).map((row) => row.record.request.repo)).toEqual(["owner/b"]);
  });
});
