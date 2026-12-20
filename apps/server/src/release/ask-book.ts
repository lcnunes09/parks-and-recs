import type Database from "better-sqlite3";
import { RELEASE_REQUEST_LIMITS, type ReleaseRequest } from "@parks-and-recs/core";

/** A request the office has picked up, and what became of it. Holds the request's few plain fields, never notes. */
export interface SeenAsk {
  readonly id: string;
  /** card-open, released, not-now, held, dismissed, stopped, expired or refused. */
  readonly outcome: string;
  /** The card opened for it, while there is one. */
  readonly entryId?: string;
  readonly request: ReleaseRequest;
  /** When the relay took the request, in milliseconds since the epoch. */
  readonly at: number;
}

/** A request held aside because its asker was not recognised. */
export interface HeldAsk {
  readonly id: string;
  readonly request: ReleaseRequest;
  readonly at: number;
  readonly reason: string;
}

interface SeenRow {
  id: string;
  outcome: string;
  entry_id: string | null;
  request: string;
  at: number;
}

const toSeen = (row: SeenRow): SeenAsk => ({
  id: row.id,
  outcome: row.outcome,
  ...(row.entry_id === null ? {} : { entryId: row.entry_id }),
  request: JSON.parse(row.request) as ReleaseRequest,
  at: row.at,
});

/**
 * What the office remembers about release requests, in its own database: which ones it has seen (so a restart never
 * opens one twice), the held list, the versions the owner said Not now to, and its place in the relay's list.
 */
export class SqliteAskBook {
  readonly #db: Database.Database;

  private constructor(db: Database.Database) {
    this.#db = db;
  }

  static open(db: Database.Database): SqliteAskBook {
    db.exec(`
      CREATE TABLE IF NOT EXISTS release_ask_seen (
        id TEXT PRIMARY KEY, outcome TEXT NOT NULL, entry_id TEXT, request TEXT NOT NULL, at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS release_ask_held (
        id TEXT PRIMARY KEY, request TEXT NOT NULL, at INTEGER NOT NULL, reason TEXT NOT NULL, n INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS release_not_now (repo TEXT NOT NULL, version TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS release_ask_state (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
    `);
    return new SqliteAskBook(db);
  }

  seen(id: string): SeenAsk | undefined {
    const row = this.#db.prepare("SELECT * FROM release_ask_seen WHERE id = ?").get(id) as
      SeenRow | undefined;
    return row === undefined ? undefined : toSeen(row);
  }

  seenByEntry(entryId: string): SeenAsk | undefined {
    const row = this.#db.prepare("SELECT * FROM release_ask_seen WHERE entry_id = ?").get(entryId) as
      SeenRow | undefined;
    return row === undefined ? undefined : toSeen(row);
  }

  markSeen(ask: SeenAsk): void {
    this.#db
      .prepare(
        "INSERT OR REPLACE INTO release_ask_seen (id, outcome, entry_id, request, at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(ask.id, ask.outcome, ask.entryId ?? null, JSON.stringify(ask.request), ask.at);
  }

  setOutcome(id: string, outcome: string, entryId?: string): void {
    this.#db
      .prepare("UPDATE release_ask_seen SET outcome = ?, entry_id = COALESCE(?, entry_id) WHERE id = ?")
      .run(outcome, entryId ?? null, id);
  }

  /** Requests whose card should still be open: after a restart the desk is empty and these are asked for again. */
  withCards(): SeenAsk[] {
    return (
      this.#db
        .prepare(
          "SELECT * FROM release_ask_seen WHERE outcome IN ('card-open', 'stopped') AND entry_id IS NOT NULL ORDER BY at",
        )
        .all() as SeenRow[]
    ).map(toSeen);
  }

  held(): HeldAsk[] {
    return (
      this.#db.prepare("SELECT * FROM release_ask_held ORDER BY n").all() as {
        id: string;
        request: string;
        at: number;
        reason: string;
      }[]
    ).map((row) => ({
      id: row.id,
      request: JSON.parse(row.request) as ReleaseRequest,
      at: row.at,
      reason: row.reason,
    }));
  }

  heldRow(id: string): HeldAsk | undefined {
    return this.held().find((row) => row.id === id);
  }

  /** Adds to the held list; past twenty the oldest is dropped, and the count of what was dropped goes up. */
  addHeld(ask: HeldAsk): void {
    const next =
      (this.#db.prepare("SELECT COALESCE(MAX(n), 0) AS n FROM release_ask_held").get() as { n: number }).n +
      1;
    this.#db
      .prepare("INSERT OR REPLACE INTO release_ask_held (id, request, at, reason, n) VALUES (?, ?, ?, ?, ?)")
      .run(ask.id, JSON.stringify(ask.request), ask.at, ask.reason, next);
    const extra = this.held().length - RELEASE_REQUEST_LIMITS.held;
    if (extra <= 0) return;
    this.#db
      .prepare(
        "DELETE FROM release_ask_held WHERE id IN (SELECT id FROM release_ask_held ORDER BY n LIMIT ?)",
      )
      .run(extra);
    this.#setState("dropped", this.droppedHeld() + extra);
  }

  removeHeld(id: string): void {
    this.#db.prepare("DELETE FROM release_ask_held WHERE id = ?").run(id);
  }

  droppedHeld(): number {
    return this.#state("dropped");
  }

  rememberNotNow(repo: string, version: string, at: number): void {
    this.#db
      .prepare("INSERT INTO release_not_now (repo, version, at) VALUES (?, ?, ?)")
      .run(repo, version, at);
    this.#db.prepare("DELETE FROM release_not_now WHERE at < ?").run(at - 7 * 24 * 60 * 60 * 1_000);
  }

  /** Whether Not now was said to this version of this project at or after `since`. */
  notNowSince(repo: string, version: string, since: number): boolean {
    return (
      this.#db
        .prepare("SELECT 1 FROM release_not_now WHERE repo = ? AND version = ? AND at >= ? LIMIT 1")
        .get(repo, version, since) !== undefined
    );
  }

  cursor(): number {
    return this.#state("cursor");
  }

  setCursor(seq: number): void {
    this.#setState("cursor", seq);
  }

  #state(key: string): number {
    const row = this.#db.prepare("SELECT value FROM release_ask_state WHERE key = ?").get(key) as
      { value: number } | undefined;
    return row?.value ?? 0;
  }

  #setState(key: string, value: number): void {
    this.#db.prepare("INSERT OR REPLACE INTO release_ask_state (key, value) VALUES (?, ?)").run(key, value);
  }
}
