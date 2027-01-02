import type { ProjectAliases, ProjectNames } from "@parks-and-recs/core";
import Database from "better-sqlite3";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS project_names (
    project TEXT PRIMARY KEY,
    name    TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS project_aliases (
    project TEXT PRIMARY KEY,
    shown_under TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS hidden_projects (
    project TEXT PRIMARY KEY
  )`;

/**
 * The names you gave projects, in the office's SQLite file, so every window, computer and restart reads the same.
 * It only stores them; whether a name is allowed is decided before it gets here.
 */
export class SqliteProjectNameBook {
  private readonly db: Database.Database;

  private constructor(db: Database.Database) {
    this.db = db;
  }

  static open(path: string): SqliteProjectNameBook {
    const db = new Database(path);
    db.pragma("journal_mode = WAL");
    db.exec(SCHEMA);
    return new SqliteProjectNameBook(db);
  }

  load(): ProjectNames {
    const rows = this.db.prepare("SELECT project, name FROM project_names").all() as readonly {
      readonly project: string;
      readonly name: string;
    }[];
    return Object.fromEntries(rows.map((row) => [row.project, row.name]));
  }

  save(project: string, name: string): void {
    if (name === "") {
      this.db.prepare("DELETE FROM project_names WHERE project = ?").run(project);
      return;
    }
    this.db
      .prepare(
        `INSERT INTO project_names (project, name) VALUES (?, ?)
         ON CONFLICT (project) DO UPDATE SET name = excluded.name`,
      )
      .run(project, name);
  }

  loadAliases(): ProjectAliases {
    const rows = this.db.prepare("SELECT project, shown_under FROM project_aliases").all() as readonly {
      readonly project: string;
      readonly shown_under: string;
    }[];
    return Object.fromEntries(rows.map((row) => [row.project, row.shown_under]));
  }

  /** An empty target removes the choice (undo). */
  saveAlias(project: string, shownUnder: string): void {
    if (shownUnder === "") {
      this.db.prepare("DELETE FROM project_aliases WHERE project = ?").run(project);
      return;
    }
    this.db
      .prepare(
        `INSERT INTO project_aliases (project, shown_under) VALUES (?, ?)
         ON CONFLICT (project) DO UPDATE SET shown_under = excluded.shown_under`,
      )
      .run(project, shownUnder);
  }

  loadHidden(): string[] {
    const rows = this.db.prepare("SELECT project FROM hidden_projects ORDER BY project").all() as readonly {
      readonly project: string;
    }[];
    return rows.map((row) => row.project);
  }

  saveHidden(project: string, hidden: boolean): void {
    if (hidden) {
      this.db.prepare("INSERT OR IGNORE INTO hidden_projects (project) VALUES (?)").run(project);
      return;
    }
    this.db.prepare("DELETE FROM hidden_projects WHERE project = ?").run(project);
  }

  close(): void {
    this.db.close();
  }
}
