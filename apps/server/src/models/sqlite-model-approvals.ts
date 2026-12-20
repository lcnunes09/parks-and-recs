import type { ModelApproval } from "@parks-and-recs/core";
import Database from "better-sqlite3";

interface ApprovalRow {
  readonly scope: ModelApproval["scope"];
  readonly scope_key: string;
  readonly model: string;
  readonly approved_on: string;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS model_approvals (
    scope       TEXT NOT NULL,
    scope_key   TEXT NOT NULL,
    model       TEXT NOT NULL,
    approved_on TEXT NOT NULL,
    PRIMARY KEY (scope, scope_key, model)
  )`;

/**
 * Before the scopes, the table held one row per teammate (`agent_id`). Those rows become teammate-wide approvals
 * ("every thread, shift or roster entry"), which is what they always meant. Runs inside one transaction, so a
 * crash cannot leave the table half moved.
 */
function migrateEarlierApprovals(db: Database.Database): void {
  const columns = db.prepare("PRAGMA table_info(model_approvals)").all() as { name: string }[];
  if (!columns.some((column) => column.name === "agent_id")) return;
  db.transaction(() => {
    db.exec("ALTER TABLE model_approvals RENAME TO model_approvals_earlier");
    db.exec(SCHEMA);
    db.exec(
      `INSERT INTO model_approvals (scope, scope_key, model, approved_on)
       SELECT 'agent', agent_id, model, approved_on FROM model_approvals_earlier`,
    );
    db.exec("DROP TABLE model_approvals_earlier");
  })();
}

/**
 * The owner's standing model approvals ("Opus 5.5 for this thread / a project / a teammate"), in the office's
 * SQLite file. It only stores them; whether a model needs one is core's job (`verdict`). Approvals stay on this
 * computer for now.
 */
export class SqliteModelApprovals {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteModelApprovals {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    migrateEarlierApprovals(db);
    return new SqliteModelApprovals(db);
  }

  list(): ModelApproval[] {
    const rows = this.db
      .prepare(
        "SELECT scope, scope_key, model, approved_on FROM model_approvals ORDER BY scope, scope_key, model",
      )
      .all() as ApprovalRow[];
    return rows.map((row) => ({
      scope: row.scope,
      key: row.scope_key,
      model: row.model,
      approvedOn: row.approved_on,
    }));
  }

  /** Approving the same reach and model again only moves the date. */
  add(approval: ModelApproval): void {
    this.db
      .prepare(
        `INSERT INTO model_approvals (scope, scope_key, model, approved_on) VALUES (?, ?, ?, ?)
         ON CONFLICT (scope, scope_key, model) DO UPDATE SET approved_on = excluded.approved_on`,
      )
      .run(approval.scope, approval.key, approval.model, approval.approvedOn);
  }

  /** Whether there was such an approval to remove. */
  remove(scope: ModelApproval["scope"], key: string, model: string): boolean {
    return (
      this.db
        .prepare("DELETE FROM model_approvals WHERE scope = ? AND scope_key = ? AND model = ?")
        .run(scope, key, model).changes === 1
    );
  }

  close(): void {
    this.db.close();
  }
}
