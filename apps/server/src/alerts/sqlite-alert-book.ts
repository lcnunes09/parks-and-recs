import { ALERTS_ON, parseAlerts, type NeedsYouAlerts } from "@parks-and-recs/core";
import Database from "better-sqlite3";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS alert_settings (
    id       INTEGER PRIMARY KEY CHECK (id = 1),
    switches TEXT NOT NULL
  )`;

/**
 * Your "Needs you alerts" switches, in the office's SQLite file: one row, so every window and every restart
 * reads the same choice. It only stores them; a row that does not read as four true/false values counts as
 * "all on", so a broken file can never silence the alert.
 */
export class SqliteAlertBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteAlertBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteAlertBook(db);
  }

  load(): NeedsYouAlerts {
    const row = this.db.prepare("SELECT switches FROM alert_settings WHERE id = 1").get() as
      { readonly switches: string } | undefined;
    if (row === undefined) return ALERTS_ON;
    try {
      return parseAlerts(JSON.parse(row.switches)) ?? ALERTS_ON;
    } catch {
      return ALERTS_ON;
    }
  }

  save(alerts: NeedsYouAlerts): void {
    this.db
      .prepare(
        `INSERT INTO alert_settings (id, switches) VALUES (1, ?)
         ON CONFLICT (id) DO UPDATE SET switches = excluded.switches`,
      )
      .run(JSON.stringify(alerts));
  }

  close(): void {
    this.db.close();
  }
}
