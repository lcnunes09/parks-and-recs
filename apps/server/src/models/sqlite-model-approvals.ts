import type { ModelApproval } from "@parks-and-recs/core";
import Database from "better-sqlite3";

interface ApprovalRow {
  readonly agent_id: string;
  readonly model: string;
  readonly approved_on: string;
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS model_approvals (
    agent_id    TEXT NOT NULL,
    model       TEXT NOT NULL,
    approved_on TEXT NOT NULL,
    PRIMARY KEY (agent_id, model)
  )`;

/**
 * The owner's standing model approvals ("Leo may use Opus 5.5"), in the office's SQLite file. It only stores
 * them; whether a model needs one is core's job (`verdict`). Approvals stay on this computer for now.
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
    return new SqliteModelApprovals(db);
  }

  list(): ModelApproval[] {
    const rows = this.db
      .prepare("SELECT agent_id, model, approved_on FROM model_approvals ORDER BY agent_id, model")
      .all() as ApprovalRow[];
    return rows.map((row) => ({ agentId: row.agent_id, model: row.model, approvedOn: row.approved_on }));
  }

  /** Approving the same agent and model again only moves the date. */
  add(approval: ModelApproval): void {
    this.db
      .prepare(
        `INSERT INTO model_approvals (agent_id, model, approved_on) VALUES (?, ?, ?)
         ON CONFLICT (agent_id, model) DO UPDATE SET approved_on = excluded.approved_on`,
      )
      .run(approval.agentId, approval.model, approval.approvedOn);
  }

  /** Whether there was such an approval to remove. */
  remove(agentId: string, model: string): boolean {
    return (
      this.db.prepare("DELETE FROM model_approvals WHERE agent_id = ? AND model = ?").run(agentId, model)
        .changes === 1
    );
  }

  close(): void {
    this.db.close();
  }
}
