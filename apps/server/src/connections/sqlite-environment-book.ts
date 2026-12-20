import Database from "better-sqlite3";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS expected_environments (
    name TEXT PRIMARY KEY
  )`;

/**
 * The cloud environments you named, in the office's SQLite file, so every window, computer and restart reads the same
 * list. It only stores them; whether a name is allowed is decided before it gets here.
 */
export class SqliteEnvironmentBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteEnvironmentBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteEnvironmentBook(db);
  }

  load(): readonly string[] {
    const rows = this.db.prepare("SELECT name FROM expected_environments ORDER BY rowid").all() as readonly {
      readonly name: string;
    }[];
    return rows.map((row) => row.name);
  }

  add(name: string): void {
    this.db.prepare("INSERT OR IGNORE INTO expected_environments (name) VALUES (?)").run(name);
  }

  close(): void {
    this.db.close();
  }
}
