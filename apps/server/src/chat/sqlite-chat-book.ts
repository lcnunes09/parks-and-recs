import Database from "better-sqlite3";
import type { ChatLine } from "@parks-and-recs/core";

interface ChatRow {
  readonly body: string;
}

// One row per line. The line is kept whole as JSON: the office made it itself, and only ever reads it back whole.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS chat_lines (
    seq  INTEGER PRIMARY KEY AUTOINCREMENT,
    at   INTEGER NOT NULL,
    body TEXT    NOT NULL
  );
  CREATE INDEX IF NOT EXISTS chat_lines_at ON chat_lines (at)`;

/** Where the office keeps today's chat, so a reload, a second tab or a restart shows the same lines. */
export interface ChatBook {
  add(line: ChatLine): void;
  /** The newest `limit` lines, oldest first. */
  newest(limit: number): ChatLine[];
  /** Lets go of every line said before `ms`. */
  forgetBefore(ms: number): void;
}

/** The chat book in the same SQLite file as the history. It stores lines; deciding what is said is `OfficeChat`'s job. */
export class SqliteChatBook implements ChatBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteChatBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteChatBook(db);
  }

  add(line: ChatLine): void {
    this.db.prepare("INSERT INTO chat_lines (at, body) VALUES (?, ?)").run(line.at, JSON.stringify(line));
  }

  newest(limit: number): ChatLine[] {
    const rows = this.db
      .prepare("SELECT body FROM chat_lines ORDER BY seq DESC LIMIT ?")
      .all(limit) as ChatRow[];
    return rows.reverse().map((row) => JSON.parse(row.body) as ChatLine);
  }

  forgetBefore(ms: number): void {
    this.db.prepare("DELETE FROM chat_lines WHERE at < ?").run(ms);
  }

  close(): void {
    this.db.close();
  }
}
