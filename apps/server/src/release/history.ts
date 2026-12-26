import type Database from "better-sqlite3";

export interface HistoryEntry {
  readonly action: "inspect" | "publish" | "request";
  readonly repo: string;
  readonly version?: string;
  readonly sha?: string;
  readonly approval?: "card" | "thread";
  readonly result:
    | "ok"
    | "published"
    | "drafted"
    | "stopped"
    | "refused"
    | "expired"
    | "dismissed"
    | "replaced"
    | "superseded";
  readonly reason?: string;
  readonly link?: string;
  /** For a request line: when the thread asked, in milliseconds since the epoch. */
  readonly askedAt?: number;
  /** For a publish: the session id of the thread whose request opened the card. An id only, never what it said. */
  readonly thread?: string;
  /** For a card that left as replaced or superseded: the version that took its place. */
  readonly byVersion?: string;
}

/** One release that really went out: the door writes it only after GitHub accepted it. */
export interface PublishedRelease {
  readonly repo: string;
  readonly version: string;
  /** When it was published, in milliseconds since the epoch. */
  readonly at: number;
  readonly link?: string;
  readonly thread?: string;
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
    // A history made before a release row could finish has no thread column; its rows read as having no thread.
    if (!columns.some((column) => column.name === "thread"))
      db.exec("ALTER TABLE release_history ADD COLUMN thread TEXT");
    // A history made before cards could be replaced or superseded has no byVersion column.
    if (!columns.some((column) => column.name === "byVersion"))
      db.exec("ALTER TABLE release_history ADD COLUMN byVersion TEXT");
    return new ReleaseHistory(db, now);
  }

  add(entry: HistoryEntry): void {
    this.#db
      .prepare(
        `INSERT INTO release_history (at, action, repo, version, sha, approval, result, reason, link, askedAt, thread, byVersion)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        entry.thread?.slice(0, 140) ?? null,
        entry.byVersion?.slice(0, 40) ?? null,
      );
  }

  /** The releases that were published, oldest first. Drafts, stops and refusals are never in it. */
  published(): PublishedRelease[] {
    const rows = this.#db
      .prepare(
        "SELECT at, repo, version, link, thread FROM release_history WHERE action = 'publish' AND result = 'published' AND version IS NOT NULL ORDER BY id ASC",
      )
      .all() as { at: number; repo: string; version: string; link: string | null; thread: string | null }[];
    return rows.map((row) => ({
      repo: row.repo,
      version: row.version,
      at: row.at,
      ...(row.link !== null ? { link: row.link } : {}),
      ...(row.thread !== null ? { thread: row.thread } : {}),
    }));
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
