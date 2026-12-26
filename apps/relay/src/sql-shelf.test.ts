import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { Mailbox, MAX_AGE_MS } from "./mailbox.ts";
import { SqlShelf, type Sql } from "./sql-shelf.ts";

/** The same shape as a Durable Object's `ctx.storage.sql`, backed by Node's own SQLite, for tests. */
function nodeSql(): Sql {
  const db = new DatabaseSync(":memory:");
  return {
    exec: (query: string, ...bindings: unknown[]) => {
      const statement = db.prepare(query);
      const rows = /^\s*select/i.test(query)
        ? (statement.all(...(bindings as SQLInputValue[])) as Record<string, unknown>[])
        : (statement.run(...(bindings as SQLInputValue[])), []);
      return { toArray: () => rows };
    },
  };
}

/**
 * Cloudflare's free plan counts every row SQLite looks at ("rows read"), 5 million a day. This SQL records how each
 * statement is carried out, so a test can say "no statement looks at the whole table of notes".
 */
function watchedSql(): { sql: Sql; wholeTableScans: () => string[]; clear: () => void } {
  const db = new DatabaseSync(":memory:");
  const scans: string[] = [];
  const sql: Sql = {
    exec: (query: string, ...bindings: unknown[]) => {
      const args = bindings as SQLInputValue[];
      for (const step of db.prepare(`EXPLAIN QUERY PLAN ${query}`).all(...args) as { detail: string }[])
        if (/^SCAN notes\b/.test(step.detail)) scans.push(query);
      const statement = db.prepare(query);
      const rows = /^\s*select/i.test(query)
        ? (statement.all(...args) as Record<string, unknown>[])
        : (statement.run(...args), []);
      return { toArray: () => rows };
    },
  };
  return { sql, wholeTableScans: () => scans, clear: () => (scans.length = 0) };
}

describe("SqlShelf (the deployed relay's storage)", () => {
  it("never looks at the whole table of notes to add one or to answer an ask (the daily read limit)", () => {
    const watched = watchedSql();
    let now = 1_000_000;
    const mailbox = new Mailbox({ shelf: new SqlShelf(watched.sql), now: () => now });
    for (let i = 0; i < 20; i += 1) mailbox.add({ n: i });
    watched.clear();

    now += 1_000;
    mailbox.add({ n: "one more" });
    mailbox.after(5);

    expect(watched.wholeTableScans()).toEqual([]);
  });

  it("still drops by age and by count without scanning, and keeps numbers going up", () => {
    const watched = watchedSql();
    const shelf = new SqlShelf(watched.sql);
    for (let seq = 1; seq <= 6; seq += 1) shelf.put({ seq, at: seq * 10, note: { seq } });
    watched.clear();

    shelf.trim(30, 100);
    expect(shelf.after(0, 10).map((e) => e.seq)).toEqual([3, 4, 5, 6]);
    shelf.trim(0, 2);
    expect(shelf.after(0, 10).map((e) => e.seq)).toEqual([5, 6]);
    shelf.trim(1_000, 2);
    expect(shelf.after(0, 10)).toEqual([]);
    expect(shelf.lastSeq()).toBe(6);
    expect(watched.wholeTableScans()).toEqual([]);
  });

  it("keeps notes in order and answers after a cursor, in pages", () => {
    const shelf = new SqlShelf(nodeSql());
    shelf.put({ seq: 1, at: 10, note: { a: 1 } });
    shelf.put({ seq: 2, at: 11, note: { a: 2 } });
    shelf.put({ seq: 3, at: 12, note: { a: 3 } });

    expect(shelf.lastSeq()).toBe(3);
    expect(shelf.size()).toBe(3);
    expect(shelf.after(1, 1)).toEqual([{ seq: 2, at: 11, note: { a: 2 } }]);
  });

  it("drops old notes and the oldest beyond the limit, but never reuses a number", () => {
    const shelf = new SqlShelf(nodeSql());
    for (let seq = 1; seq <= 4; seq += 1) shelf.put({ seq, at: seq * 10, note: { seq } });

    shelf.trim(20, 2);

    expect(shelf.after(0, 10).map((e) => e.seq)).toEqual([3, 4]);
    shelf.trim(100, 10);
    expect(shelf.size()).toBe(0);
    expect(shelf.lastSeq()).toBe(4);
  });

  it("starts from where it left off after a restart (same storage, new shelf)", () => {
    const sql = nodeSql();
    new SqlShelf(sql).put({ seq: 7, at: 1, note: {} });

    expect(new SqlShelf(sql).lastSeq()).toBe(7);
  });

  it("works under the mailbox: Old notes go", () => {
    let now = 0;
    const mailbox = new Mailbox({ shelf: new SqlShelf(nodeSql()), now: () => now });
    mailbox.add({ type: "prompt_received" });
    now = MAX_AGE_MS + 1;

    expect(mailbox.after(0)).toEqual([]);
  });

  it("reads numbers that SQLite hands back as big integers or text, and an empty answer as 0", () => {
    const answers = new Map<string, Record<string, unknown>[]>([
      ["SELECT last", [{ last: 7n }]],
      ["SELECT COUNT", []],
      ["SELECT seq", [{ seq: "8", at: 5n, note: "{}" }]],
    ]);
    const fake: Sql = {
      exec: (query) => ({
        toArray: () => [...answers].find(([start]) => query.startsWith(start))?.[1] ?? [],
      }),
    };
    const shelf = new SqlShelf(fake);

    expect(shelf.lastSeq()).toBe(7);
    expect(shelf.size()).toBe(0);
    expect(shelf.after(0, 10)).toEqual([{ seq: 8, at: 5, note: {} }]);
  });

  it("keeps the shared seed across a restart, and the first one kept wins", () => {
    const sql = nodeSql();
    const shelf = new SqlShelf(sql);
    expect(shelf.seed()).toBeUndefined();

    expect(shelf.keepSeed("seed-a")).toBe("seed-a");
    expect(shelf.keepSeed("seed-b")).toBe("seed-a");
    expect(new SqlShelf(sql).seed()).toBe("seed-a");
  });

  it("keeps cloud reporter files by checksum, newest few only, over a restart", () => {
    const sql = nodeSql();
    const shelf = new SqlShelf(sql);
    for (const name of ["a", "b", "c", "d"]) shelf.keepReporter(name.repeat(64), `// ${name}`);

    const restarted = new SqlShelf(sql);
    expect(restarted.reporter("a".repeat(64))).toBeUndefined();
    expect(restarted.reporter("d".repeat(64))).toBe("// d");
    expect(restarted.reporter("b".repeat(64))).toBe("// b");
  });
});

describe("SqlShelf, the signed note of the current reporter", () => {
  it("keeps the newest note as text, and survives a restart", () => {
    const sql = nodeSql();
    expect(new SqlShelf(sql).currentNote()).toBeUndefined();
    new SqlShelf(sql).keepCurrentNote("first");
    new SqlShelf(sql).keepCurrentNote("second");
    expect(new SqlShelf(sql).currentNote()).toBe("second");
  });

  it("reads one row to answer, so it costs next to nothing against the daily limit", () => {
    const { sql, wholeTableScans, clear } = watchedSql();
    const shelf = new SqlShelf(sql);
    shelf.keepCurrentNote("x");
    clear();
    shelf.currentNote();
    shelf.keepCurrentNote("y");
    expect(wholeTableScans()).toEqual([]);
  });
});

describe("SqlShelf hires (the daily read limit)", () => {
  /** SQL that records every statement the database carries out as a whole-table scan of `hires`. */
  function watchedHires(): { sql: Sql; scans: string[] } {
    const db = new DatabaseSync(":memory:");
    const scans: string[] = [];
    const sql: Sql = {
      exec: (query: string, ...bindings: unknown[]) => {
        const args = bindings as SQLInputValue[];
        for (const step of db.prepare(`EXPLAIN QUERY PLAN ${query}`).all(...args) as { detail: string }[])
          if (/^SCAN hires\b/.test(step.detail)) scans.push(query);
        const statement = db.prepare(query);
        const rows = /^\s*select/i.test(query)
          ? (statement.all(...args) as Record<string, unknown>[])
          : (statement.run(...args), []);
        return { toArray: () => rows };
      },
    };
    return { sql, scans };
  }

  it("never reads the whole hires table: by id, by number or by status only", () => {
    const watched = watchedHires();
    const shelf = new SqlShelf(watched.sql);
    shelf.putHire("a", "pending", { agentId: "a" });
    shelf.putHire("b", "hired", { agentId: "b" });

    shelf.hire("a");
    shelf.hiresAfter(0, 100);
    shelf.putHire("a", "hired", { agentId: "a" });

    expect(watched.scans).toEqual([]);
  });

  it("numbers each change, so an office asks only for what is new", () => {
    const shelf = new SqlShelf(nodeSql());
    expect(shelf.putHire("a", "pending", { n: 1 })).toBe(1);
    expect(shelf.putHire("b", "pending", { n: 2 })).toBe(2);
    expect(shelf.putHire("a", "hired", { n: 3 })).toBe(3);

    expect(shelf.hiresAfter(1, 10).map((h) => [h.agentId, h.seq])).toEqual([
      ["b", 2],
      ["a", 3],
    ]);
    expect(shelf.hire("a")).toMatchObject({ status: "hired", record: { n: 3 } });
  });
});

describe("SqlShelf joins (join-with-office-code)", () => {
  const record = (at: number, extra: Record<string, unknown> = {}) => ({
    name: "Work-PC",
    publicKey: "p".repeat(43),
    at,
    ...extra,
  });

  it("keeps a request, numbers each change and counts by status", () => {
    const shelf = new SqlShelf(nodeSql());
    expect(shelf.putJoin("a", "waiting", record(1))).toBe(1);
    expect(shelf.putJoin("b", "waiting", record(2))).toBe(2);
    expect(shelf.putJoin("a", "refused", record(1))).toBe(3);

    expect(shelf.joinsAfter(1, 10).map((j) => [j.id, j.seq])).toEqual([
      ["b", 2],
      ["a", 3],
    ]);
    expect(shelf.join("a")).toMatchObject({ status: "refused" });
    expect(shelf.countJoins("waiting")).toBe(1);
  });

  it("lapses waiting requests asked before a time, and only those", () => {
    const shelf = new SqlShelf(nodeSql());
    shelf.putJoin("old", "waiting", record(10));
    shelf.putJoin("new", "waiting", record(100));
    shelf.putJoin("done", "approved", record(10, { sealed: "s" }));

    shelf.expireJoins(50);

    expect(shelf.join("old")?.status).toBe("expired");
    expect(shelf.join("new")?.status).toBe("waiting");
    expect(shelf.join("done")?.status).toBe("approved");
  });

  it("never reads the whole joins table: by id, by number or by status only", () => {
    const db = new DatabaseSync(":memory:");
    const scans: string[] = [];
    const sql: Sql = {
      exec: (query: string, ...bindings: unknown[]) => {
        const args = bindings as SQLInputValue[];
        for (const step of db.prepare(`EXPLAIN QUERY PLAN ${query}`).all(...args) as { detail: string }[])
          if (/^SCAN joins\b/.test(step.detail)) scans.push(query);
        const statement = db.prepare(query);
        const rows =
          /^\s*(select|update)/i.test(query) && /^\s*select/i.test(query)
            ? (statement.all(...args) as Record<string, unknown>[])
            : (statement.run(...args), []);
        return { toArray: () => rows };
      },
    };
    const shelf = new SqlShelf(sql);
    shelf.putJoin("a", "waiting", record(1));

    shelf.join("a");
    shelf.joinsAfter(0, 100);
    shelf.countJoins("waiting");
    shelf.expireJoins(5);
    shelf.putJoin("a", "approved", record(1, { sealed: "s" }));

    expect(scans).toEqual([]);
  });
});

describe("SqlShelf library (shared-agent-library)", () => {
  it("keeps agents and the address word across a restart, numbering each change", () => {
    const db = nodeSql();
    const first = new SqlShelf(db);
    expect(first.libraryId()).toBeUndefined();
    expect(first.putLibraryAgent("a", { slug: "a", v: 1 })).toBe(1);
    expect(first.putLibraryAgent("b", { slug: "b", v: 1 })).toBe(2);
    expect(first.putLibraryAgent("a", { slug: "a", v: 2 })).toBe(3);
    first.keepLibraryId("w".repeat(32));
    first.keepLibraryId("x".repeat(32));

    const second = new SqlShelf(db);
    expect(second.libraryCount()).toBe(2);
    expect(second.libraryAgent("a")).toEqual({ slug: "a", record: { slug: "a", v: 2 }, seq: 3 });
    expect(second.libraryAfter(2, 10).map((row) => row.slug)).toEqual(["a"]);
    expect(second.libraryId()).toBe("x".repeat(32));
    expect(second.libraryAgent("none")).toBeUndefined();
  });
});

describe("SqlShelf, the signed rules", () => {
  it("keeps the newest rules as text, and survives a restart", () => {
    const sql = nodeSql();
    expect(new SqlShelf(sql).currentRules()).toBeUndefined();
    new SqlShelf(sql).keepCurrentRules("first");
    new SqlShelf(sql).keepCurrentRules("second");
    expect(new SqlShelf(sql).currentRules()).toBe("second");
  });

  it("reads one row to answer, so it costs next to nothing against the daily limit", () => {
    const { sql, wholeTableScans, clear } = watchedSql();
    const shelf = new SqlShelf(sql);
    shelf.keepCurrentRules("x");
    clear();
    shelf.currentRules();
    shelf.keepCurrentRules("y");
    expect(wholeTableScans()).toEqual([]);
  });
});
