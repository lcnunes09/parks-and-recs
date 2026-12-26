import Database from "better-sqlite3";
import type { BuiltEntry } from "@parks-and-recs/core";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS desks (
    agent_id TEXT PRIMARY KEY,
    desk     TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS built (
    id    TEXT PRIMARY KEY,
    stamp INTEGER NOT NULL
  )`;

/** What the planner needs to remember: who sits where, and which places have been built. */
export interface DeskBook {
  loadDesks(): Map<string, string>;
  saveDesks(desks: ReadonlyMap<string, string>): void;
  loadBuilt(): BuiltEntry[];
  saveBuilt(built: readonly BuiltEntry[]): void;
  /** The old numbered desks, read once so nobody moves when the office changes over. */
  loadOldSeats(): Map<string, number>;
}

/**
 * Remembers desk ids (`home:4`, `hires:0:3`, `pod:builder:1:2`) and the built list in the same SQLite file as
 * the history. Deciding who sits where is core's job (`seatPeople`); this class only stores the answer.
 * The old `seats` table is only read, never changed, so going back to an older office still finds its desks.
 */
export class SqliteDeskBook implements DeskBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteDeskBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteDeskBook(db);
  }

  loadDesks(): Map<string, string> {
    const rows = this.db.prepare("SELECT agent_id, desk FROM desks").all() as {
      agent_id: string;
      desk: string;
    }[];
    return new Map(rows.map((row) => [row.agent_id, row.desk]));
  }

  saveDesks(desks: ReadonlyMap<string, string>): void {
    const insert = this.db.prepare("INSERT INTO desks (agent_id, desk) VALUES (?, ?)");
    this.db.transaction(() => {
      this.db.prepare("DELETE FROM desks").run();
      for (const [agentId, desk] of desks) insert.run(agentId, desk);
    })();
  }

  loadBuilt(): BuiltEntry[] {
    return this.db.prepare("SELECT id, stamp FROM built ORDER BY stamp, id").all() as BuiltEntry[];
  }

  saveBuilt(built: readonly BuiltEntry[]): void {
    const insert = this.db.prepare("INSERT INTO built (id, stamp) VALUES (?, ?)");
    this.db.transaction(() => {
      this.db.prepare("DELETE FROM built").run();
      for (const entry of built) insert.run(entry.id, entry.stamp);
    })();
  }

  loadOldSeats(): Map<string, number> {
    const table = this.db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'seats'")
      .get();
    if (table === undefined) return new Map();
    const rows = this.db.prepare("SELECT agent_id, seat FROM seats").all() as {
      agent_id: string;
      seat: number;
    }[];
    return new Map(rows.map((row) => [row.agent_id, row.seat]));
  }

  close(): void {
    this.db.close();
  }
}
