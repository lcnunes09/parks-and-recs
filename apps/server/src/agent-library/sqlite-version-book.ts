import Database from "better-sqlite3";

export interface StoredVersion {
  readonly slug: string;
  readonly version: number;
  readonly json: string;
  readonly changedAt: number;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS agent_versions (
    slug       TEXT NOT NULL,
    version    INTEGER NOT NULL,
    json       TEXT NOT NULL,
    changed_at INTEGER NOT NULL,
    PRIMARY KEY (slug, version)
  );
  CREATE TABLE IF NOT EXISTS agent_proposals (
    slug       TEXT PRIMARY KEY,
    json       TEXT NOT NULL,
    changed_at INTEGER NOT NULL
  )`;

/** How many versions of one agent are kept. Older ones are dropped, never the newest. */
export const KEPT_VERSIONS = 20;

/** Stores agent versions (append only, newest 20 per agent) and at most one waiting proposal per agent. It only stores. */
export class SqliteVersionBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteVersionBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteVersionBook(db);
  }

  /** Adds a version and drops the oldest ones, as one step: a crash between the two cannot leave extras. */
  append(entry: StoredVersion): void {
    this.db.transaction(() => {
      this.db
        .prepare(
          "INSERT OR REPLACE INTO agent_versions (slug, version, json, changed_at) VALUES (?, ?, ?, ?)",
        )
        .run(entry.slug, entry.version, entry.json, entry.changedAt);
      this.db
        .prepare(
          `DELETE FROM agent_versions WHERE slug = ? AND version NOT IN
             (SELECT version FROM agent_versions WHERE slug = ? ORDER BY version DESC LIMIT ?)`,
        )
        .run(entry.slug, entry.slug, KEPT_VERSIONS);
    })();
  }

  /** Newest first. */
  history(slug: string): StoredVersion[] {
    return (
      this.db
        .prepare(
          "SELECT slug, version, json, changed_at FROM agent_versions WHERE slug = ? ORDER BY version DESC",
        )
        .all(slug) as { slug: string; version: number; json: string; changed_at: number }[]
    ).map((row) => ({ slug: row.slug, version: row.version, json: row.json, changedAt: row.changed_at }));
  }

  slugs(): string[] {
    return (
      this.db.prepare("SELECT DISTINCT slug FROM agent_versions ORDER BY slug").all() as { slug: string }[]
    ).map((row) => row.slug);
  }

  setProposal(slug: string, json: string, changedAt: number): void {
    this.db
      .prepare("INSERT OR REPLACE INTO agent_proposals (slug, json, changed_at) VALUES (?, ?, ?)")
      .run(slug, json, changedAt);
  }

  proposal(slug: string): { json: string; changedAt: number } | undefined {
    const row = this.db.prepare("SELECT json, changed_at FROM agent_proposals WHERE slug = ?").get(slug) as
      { json: string; changed_at: number } | undefined;
    return row ? { json: row.json, changedAt: row.changed_at } : undefined;
  }

  clearProposal(slug: string): void {
    this.db.prepare("DELETE FROM agent_proposals WHERE slug = ?").run(slug);
  }

  close(): void {
    this.db.close();
  }
}
