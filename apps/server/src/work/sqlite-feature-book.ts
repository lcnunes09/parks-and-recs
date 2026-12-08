import type { FeatureApproval, Stage } from "@parks-and-recs/core";
import Database from "better-sqlite3";

interface ApprovalRow {
  readonly project: string;
  readonly feature: string;
  readonly stage: Stage;
  readonly approved_at: number;
}
interface RoleRow {
  readonly session_id: string;
  readonly role: string;
}
interface NameRow {
  readonly session_id: string;
  readonly feature: string;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS feature_approvals (
    project     TEXT    NOT NULL,
    feature     TEXT    NOT NULL,
    stage       TEXT    NOT NULL,
    approved_at INTEGER NOT NULL,
    PRIMARY KEY (project, feature, stage)
  );
  CREATE TABLE IF NOT EXISTS feature_names (
    session_id TEXT PRIMARY KEY,
    feature    TEXT NOT NULL,
    named_at   INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS thread_roles (
    session_id TEXT PRIMARY KEY,
    role       TEXT NOT NULL,
    chosen_at  INTEGER NOT NULL
  )`;

/** The most names kept: the oldest are dropped first, so a table can never grow without end. */
const MAX_NAMES = 500;

/**
 * Your feature approvals and the feature names you gave threads, in the office's SQLite file. It only stores
 * them (Single Responsibility): which approvals count is core's job.
 */
export class SqliteFeatureBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteFeatureBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteFeatureBook(db);
  }

  approvals(): FeatureApproval[] {
    const rows = this.db
      .prepare(
        "SELECT project, feature, stage, approved_at FROM feature_approvals ORDER BY project, feature, stage",
      )
      .all() as ApprovalRow[];
    return rows.map((r) => ({ project: r.project, feature: r.feature, stage: r.stage, at: r.approved_at }));
  }

  /** Approving the same stage again only moves the time. */
  approve(approval: FeatureApproval): void {
    this.db
      .prepare(
        `INSERT INTO feature_approvals (project, feature, stage, approved_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (project, feature, stage) DO UPDATE SET approved_at = excluded.approved_at`,
      )
      .run(approval.project, approval.feature, approval.stage, approval.at);
  }

  names(): Map<string, string> {
    const rows = this.db.prepare("SELECT session_id, feature FROM feature_names").all() as NameRow[];
    return new Map(rows.map((r) => [r.session_id, r.feature]));
  }

  name(sessionId: string, feature: string, at: number): void {
    this.db
      .prepare(
        `INSERT INTO feature_names (session_id, feature, named_at) VALUES (?, ?, ?)
         ON CONFLICT (session_id) DO UPDATE SET feature = excluded.feature, named_at = excluded.named_at`,
      )
      .run(sessionId, feature, at);
    this.db
      .prepare(
        `DELETE FROM feature_names WHERE session_id NOT IN
           (SELECT session_id FROM feature_names ORDER BY named_at DESC, session_id LIMIT ?)`,
      )
      .run(MAX_NAMES);
  }

  /** The roles you chose for threads that named none, by thread. */
  roles(): Map<string, string> {
    const rows = this.db.prepare("SELECT session_id, role FROM thread_roles").all() as RoleRow[];
    return new Map(rows.map((r) => [r.session_id, r.role]));
  }

  chooseRole(sessionId: string, role: string, at: number): void {
    this.db
      .prepare(
        `INSERT INTO thread_roles (session_id, role, chosen_at) VALUES (?, ?, ?)
         ON CONFLICT (session_id) DO UPDATE SET role = excluded.role, chosen_at = excluded.chosen_at`,
      )
      .run(sessionId, role, at);
    this.db
      .prepare(
        `DELETE FROM thread_roles WHERE session_id NOT IN
           (SELECT session_id FROM thread_roles ORDER BY chosen_at DESC, session_id LIMIT ?)`,
      )
      .run(MAX_NAMES);
  }

  /** Forgets a name (an empty name from the card). */
  unname(sessionId: string): void {
    this.db.prepare("DELETE FROM feature_names WHERE session_id = ?").run(sessionId);
  }

  close(): void {
    this.db.close();
  }
}
