import { planReadingSchema, type PlanReading } from "@parks-and-recs/core";
import Database from "better-sqlite3";

/** One row, id 1: the last reading only. Older readings have no use, so they are replaced, not kept. */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS plan_reading (
    id      INTEGER PRIMARY KEY CHECK (id = 1),
    reading TEXT    NOT NULL
  )`;

/**
 * The plan meter's last reading (show-work-tokens), in the same SQLite file as the history, so the Tokens tab still
 * shows it after a restart. Two percentages, two reset times and when they arrived: nothing else.
 */
export class SqlitePlanBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqlitePlanBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqlitePlanBook(db);
  }

  /** The last reading, or undefined when there is none (or the row is not in the expected shape). */
  latest(): PlanReading | undefined {
    const row = this.db.prepare("SELECT reading FROM plan_reading WHERE id = 1").get() as
      { readonly reading: string } | undefined;
    if (row === undefined) return undefined;
    try {
      const parsed = planReadingSchema.safeParse(JSON.parse(row.reading));
      return parsed.success ? parsed.data : undefined;
    } catch {
      return undefined;
    }
  }

  save(reading: PlanReading): void {
    const text = JSON.stringify(reading);
    this.db
      .prepare(
        "INSERT INTO plan_reading (id, reading) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET reading = ?",
      )
      .run(text, text);
  }

  close(): void {
    this.db.close();
  }
}
