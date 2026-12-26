import Database from "better-sqlite3";

/**
 * How many lines the local model wrote on each day. A call here costs no money and moves no purse; the count only
 * feeds the chip ("lines today") and the daily cap, so it lives in its own small table, never in the spend ledger.
 */
export interface LocalCalls {
  record(day: string, activity: string): void;
  countOn(day: string): number;
}

export class MemoryLocalCalls implements LocalCalls {
  readonly #days = new Map<string, number>();
  record(day: string): void {
    this.#days.set(day, (this.#days.get(day) ?? 0) + 1);
  }
  countOn(day: string): number {
    return this.#days.get(day) ?? 0;
  }
}

export class SqliteLocalCalls implements LocalCalls {
  readonly #db: Database.Database;
  private constructor(db: Database.Database) {
    this.#db = db;
  }

  static open(path: string): SqliteLocalCalls {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(
      `CREATE TABLE IF NOT EXISTS local_calls (at TEXT NOT NULL, day TEXT NOT NULL, activity TEXT NOT NULL);
       CREATE INDEX IF NOT EXISTS local_calls_day ON local_calls(day)`,
    );
    return new SqliteLocalCalls(db);
  }

  record(day: string, activity: string): void {
    this.#db
      .prepare("INSERT INTO local_calls (at, day, activity) VALUES (?, ?, ?)")
      .run(new Date().toISOString(), day, activity);
  }

  countOn(day: string): number {
    const row = this.#db.prepare("SELECT COUNT(*) AS n FROM local_calls WHERE day = ?").get(day) as {
      n: number;
    };
    return row.n;
  }

  close(): void {
    this.#db.close();
  }
}
