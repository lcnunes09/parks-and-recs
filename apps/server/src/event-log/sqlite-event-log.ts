import { parseAgentEvent, type AgentEvent } from "@parks-and-recs/core";
import Database from "better-sqlite3";
import type { AppendResult, EventLog } from "./event-log.ts";

interface EventRow {
  readonly seq: number;
  readonly body: string;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS events (
    seq         INTEGER PRIMARY KEY,
    event_id    TEXT    NOT NULL UNIQUE,
    received_at TEXT    NOT NULL,
    body        TEXT    NOT NULL
  )`;

/** The history stored in one SQLite file (or in memory for tests, with path ":memory:"). */
export class SqliteEventLog implements EventLog {
  private readonly db: Database.Database;
  private readonly insert: Database.Statement<[string, string, string]>;

  private constructor(db: Database.Database) {
    this.db = db;
    this.insert = db.prepare("INSERT OR IGNORE INTO events (event_id, received_at, body) VALUES (?, ?, ?)");
  }

  static open(path: string): SqliteEventLog {
    const db = new Database(path);
    // WAL lets the health check read while a note is being written.
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteEventLog(db);
  }

  append(event: AgentEvent, receivedAt: Date): AppendResult {
    // INSERT OR IGNORE + the UNIQUE event_id makes a re-sent note harmless (idempotent).
    const { changes } = this.insert.run(event.eventId, receivedAt.toISOString(), JSON.stringify(event));
    return changes === 1 ? "recorded" : "duplicate";
  }

  *replay(): Iterable<AgentEvent> {
    const rows = this.db.prepare("SELECT seq, body FROM events ORDER BY seq").iterate() as Iterable<EventRow>;
    for (const row of rows) {
      // Re-check stored notes with the same rules as new ones (defence in depth). A damaged history
      // stops the office loudly; silently skipping entries would show a wrong office.
      const result = parseAgentEvent(JSON.parse(row.body));
      if (!result.ok) throw new Error(`The office history is damaged at entry ${row.seq}.`);
      yield result.event;
    }
  }

  isReadable(): boolean {
    if (!this.db.open) return false;
    try {
      this.db.prepare("SELECT 1").get();
      return true;
    } catch {
      return false;
    }
  }

  close(): void {
    this.db.close();
  }
}
