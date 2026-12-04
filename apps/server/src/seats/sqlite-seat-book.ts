import Database from "better-sqlite3";

interface SeatRow {
  readonly agent_id: string;
  readonly seat: number;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS seats (
    agent_id TEXT    PRIMARY KEY,
    seat     INTEGER NOT NULL UNIQUE
  )`;

/**
 * Remembers who sits at which desk, in the same SQLite file as the history. Deciding seats is core's job
 * (`assignSeats`); this class only stores the answer, so a restart or a roster edit never moves anyone.
 */
export class SqliteSeatBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteSeatBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteSeatBook(db);
  }

  load(): Map<string, number> {
    const rows = this.db.prepare("SELECT agent_id, seat FROM seats").all() as SeatRow[];
    return new Map(rows.map((row) => [row.agent_id, row.seat]));
  }

  /** Replaces the plan in one transaction: either all of it is saved or none of it. */
  save(seats: ReadonlyMap<string, number>): void {
    const insert = this.db.prepare("INSERT INTO seats (agent_id, seat) VALUES (?, ?)");
    this.db.transaction(() => {
      this.db.prepare("DELETE FROM seats").run();
      for (const [agentId, seat] of seats) insert.run(agentId, seat);
    })();
  }

  close(): void {
    this.db.close();
  }
}
