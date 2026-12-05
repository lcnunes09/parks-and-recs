import type { Spent } from "@parks-and-recs/core";
import Database from "better-sqlite3";
import { spentFrom, type DayTotal, type SpendLedger, type SpendRow, type Thought } from "./spend-ledger.ts";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS token_spend (
    at       TEXT    NOT NULL,
    day      TEXT    NOT NULL,
    purse    TEXT    NOT NULL CHECK (purse IN ('fun', 'growth', 'bonus')),
    agent    TEXT,
    activity TEXT    NOT NULL CHECK (activity IN ('banter', 'reflection', 'speech')),
    tokens   INTEGER NOT NULL CHECK (tokens >= 0)
  );
  CREATE INDEX IF NOT EXISTS token_spend_day ON token_spend(day);
  CREATE TABLE IF NOT EXISTS star_of_week (
    week  TEXT PRIMARY KEY,
    agent TEXT
  );
  CREATE TABLE IF NOT EXISTS thoughts (
    agent TEXT NOT NULL,
    day   TEXT NOT NULL,
    text  TEXT NOT NULL,
    PRIMARY KEY (agent, day)
  )`;

/** The spend record and the star table, in the office's SQLite file (or ":memory:" for tests). */
export class SqliteSpendLedger implements SpendLedger {
  readonly #db: Database.Database;
  readonly #insert: Database.Statement<[string, string, string, string | null, string, number]>;

  private constructor(db: Database.Database) {
    this.#db = db;
    this.#insert = db.prepare(
      "INSERT INTO token_spend (at, day, purse, agent, activity, tokens) VALUES (?, ?, ?, ?, ?, ?)",
    );
  }

  static open(path: string): SqliteSpendLedger {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteSpendLedger(db);
  }

  spentOn(day: string, bonusFrom: string): Spent {
    const rows = this.#db
      .prepare("SELECT * FROM token_spend WHERE day = ? OR (purse = 'bonus' AND day >= ? AND day <= ?)")
      .all(day, bonusFrom, day) as SpendRow[];
    return spentFrom(rows, day, bonusFrom);
  }

  record(rows: readonly SpendRow[]): void {
    // One transaction: a refused row refuses the whole call's record, so totals are never half-written.
    this.#db.transaction(() => {
      for (const r of rows) this.#insert.run(r.at, r.day, r.purse, r.agent, r.activity, r.tokens);
    })();
  }

  days(from: string, to: string): DayTotal[] {
    return this.#db
      .prepare(
        `SELECT day,
                SUM(CASE WHEN purse = 'fun' THEN tokens ELSE 0 END)    AS fun,
                SUM(CASE WHEN purse = 'growth' THEN tokens ELSE 0 END) AS growth,
                SUM(CASE WHEN purse = 'bonus' THEN tokens ELSE 0 END)  AS bonus
           FROM token_spend WHERE day >= ? AND day <= ? GROUP BY day ORDER BY day`,
      )
      .all(from, to) as DayTotal[];
  }

  starOf(week: string): string | null | undefined {
    const row = this.#db.prepare("SELECT agent FROM star_of_week WHERE week = ?").get(week) as
      { agent: string | null } | undefined;
    return row?.agent;
  }

  setStar(week: string, agent: string | null): void {
    this.#db.prepare("INSERT OR IGNORE INTO star_of_week (week, agent) VALUES (?, ?)").run(week, agent);
  }

  saveThought(agent: string, day: string, text: string): void {
    this.#db
      .prepare("INSERT OR REPLACE INTO thoughts (agent, day, text) VALUES (?, ?, ?)")
      .run(agent, day, text);
  }

  thoughts(): Map<string, Thought> {
    const rows = this.#db
      .prepare(
        `SELECT agent, day, text FROM thoughts t
          WHERE day = (SELECT MAX(day) FROM thoughts WHERE agent = t.agent) ORDER BY agent`,
      )
      .all() as { agent: string; day: string; text: string }[];
    return new Map(rows.map((row) => [row.agent, { day: row.day, text: row.text }]));
  }

  close(): void {
    this.#db.close();
  }
}
