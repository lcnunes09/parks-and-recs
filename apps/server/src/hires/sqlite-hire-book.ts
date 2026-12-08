import { parseHireRecord, type HireRecord } from "@parks-and-recs/core";
import Database from "better-sqlite3";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS hires (
    agent_id TEXT PRIMARY KEY,
    json     TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS hire_cursor (
    id   INTEGER PRIMARY KEY CHECK (id = 1),
    last INTEGER NOT NULL
  )`;

/**
 * The hired list, in the office's own SQLite file, so a restart, or a relay that is down, never loses a hire
 * (new-agents-join-office). It only stores; every row is read back through the same checks as one from the relay,
 * and a row that no longer passes is skipped, never drawn. Retired rows stay (the old name and look come back
 * on a re-hire).
 */
export class SqliteHireBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteHireBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteHireBook(db);
  }

  load(): HireRecord[] {
    const rows = this.db.prepare("SELECT json FROM hires ORDER BY agent_id").all() as { json: string }[];
    return rows.flatMap((row) => {
      try {
        const parsed = parseHireRecord(JSON.parse(row.json));
        return parsed.ok ? [parsed.record] : [];
      } catch {
        return [];
      }
    });
  }

  save(record: HireRecord): void {
    this.db
      .prepare("INSERT OR REPLACE INTO hires (agent_id, json) VALUES (?, ?)")
      .run(record.agentId, JSON.stringify(record));
  }

  /** How far this office has read the relay's hired list (the relay's change number). */
  cursor(): number {
    const row = this.db.prepare("SELECT last FROM hire_cursor WHERE id = 1").get() as
      { last: number } | undefined;
    return row?.last ?? 0;
  }

  setCursor(last: number): void {
    this.db.prepare("INSERT OR REPLACE INTO hire_cursor (id, last) VALUES (1, ?)").run(last);
  }

  /** Test seam: damages a stored row the way an old or hand-edited file could. */
  corruptForTest(agentId: string): void {
    this.db.prepare("UPDATE hires SET json = ? WHERE agent_id = ?").run('{"status":"boss"}', agentId);
  }

  close(): void {
    this.db.close();
  }
}
