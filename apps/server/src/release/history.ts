import type Database from "better-sqlite3";

export interface HistoryEntry {
  readonly action: "inspect" | "publish" | "request";
  readonly repo: string;
  readonly version?: string;
  readonly sha?: string;
  readonly approval?: "card" | "thread";
  readonly result: "ok" | "published" | "drafted" | "stopped" | "refused" | "expired" | "dismissed";
  readonly reason?: string;
  readonly link?: string;
  /** For a request line: when the thread asked, in milliseconds since the epoch. */
  readonly askedAt?: number;
}

export interface HistoryRow extends HistoryEntry {
  readonly at: number;
}

const MAX_REASON = 300;

/**
 * Every look and every release Rosa makes: when, which project, which version, who approved, what happened.
 * Never tokens or note text, so reading it is always safe.
 */
export class ReleaseHistory {
  readonly #db: Database.Database;
  readonly #now: () => number;

  private constructor(db: Database.Database, now: () => number) {
    this.#db = db;
    this.#now = now;
  }

  static open(db: Database.Database, now: () => number): ReleaseHistory {
    db.exec(`CREATE TABLE IF NOT EXISTS release_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, action TEXT NOT NULL, repo TEXT NOT NULL,
      version TEXT, sha TEXT, approval TEXT, result TEXT NOT NULL, reason TEXT, link TEXT, askedAt INTEGER)`);
    // A history made before request lines existed has no such column yet.
    const columns = db.prepare("PRAGMA table_info(release_history)").all() as { name: string }[];
    if (!columns.some((column) => column.name === "askedAt"))
      db.exec("ALTER TABLE release_history ADD COLUMN askedAt INTEGER");
    return new ReleaseHistory(db, now);
  }

  add(entry: HistoryEntry): void {
    this.#db
      .prepare(
        `INSERT INTO release_history (at, action, repo, version, sha, approval, result, reason, link, askedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        this.#now(),
        entry.action,
        entry.repo.slice(0, 140),
        entry.version ?? null,
        entry.sha ?? null,
        entry.approval ?? null,
        entry.result,
        entry.reason?.slice(0, MAX_REASON) ?? null,
        entry.link ?? null,
        entry.askedAt ?? null,
      );
  }

  /** Newest first. */
  list(limit = 100): HistoryRow[] {
    const rows = this.#db
      .prepare("SELECT * FROM release_history ORDER BY id DESC LIMIT ?")
      .all(limit) as Record<string, unknown>[];
    return rows.map(
      (row) =>
        Object.fromEntries(
          Object.entries(row).filter(([key, value]) => value !== null && key !== "id"),
        ) as unknown as HistoryRow,
    );
  }
}
