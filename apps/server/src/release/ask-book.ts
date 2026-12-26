import type Database from "better-sqlite3";
import { RELEASE_REQUEST_LIMITS, type ReleaseRequest } from "@parks-and-recs/core";
import type { HeldReason } from "./ask-checks.ts";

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
  /** When this office picked it up (so a card can say how long it waited). Left out for older rows. */
  readonly pickedUpAt?: number;
  /** False for a card the owner opened anyway for an asker the office did not recognise. */
  readonly recognised?: boolean;
}

/** A request held aside because its asker was not recognised. */
export interface HeldAsk {
  readonly id: string;
  readonly request: ReleaseRequest;
  readonly at: number;
  readonly reason: HeldReason;
  /** When this office picked the request up. */
  readonly pickedUpAt: number;
}

interface SeenRow {
  id: string;
  outcome: string;
  entry_id: string | null;
  request: string;
  at: number;
  picked: number | null;
  recognised: number | null;
}

const CODES: readonly string[] = ["never-heard", "role-differs", "project-differs"];

/** Reads a stored reason; a row written before reasons were codes reads as "never heard". */
function parseReason(text: string): HeldReason {
  try {
    const value = JSON.parse(text) as { code?: unknown; reported?: unknown };
    if (typeof value.code === "string" && CODES.includes(value.code))
      return {
        code: value.code as HeldReason["code"],
        ...(value.code === "role-differs" && typeof value.reported === "string"
          ? { reported: value.reported.slice(0, 40) }
          : {}),
      };
  } catch {
    // An older row held plain words: fall through.
  }
  return { code: "never-heard" };
}

/** Adds a column to a table that an earlier build made without it. */
function ensureColumn(db: Database.Database, table: string, column: string, type: string): void {
  const have = (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some(
    (c) => c.name === column,
  );
  if (!have) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
}

const toSeen = (row: SeenRow): SeenAsk => ({
  id: row.id,
  outcome: row.outcome,
  ...(row.entry_id === null ? {} : { entryId: row.entry_id }),
  request: JSON.parse(row.request) as ReleaseRequest,
  at: row.at,
  ...(row.picked === null ? {} : { pickedUpAt: row.picked }),
  ...(row.recognised === null ? {} : { recognised: row.recognised === 1 }),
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
      CREATE TABLE IF NOT EXISTS release_ask_refused (at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS release_not_now (repo TEXT NOT NULL, version TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS release_ask_state (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
    `);
    ensureColumn(db, "release_ask_seen", "picked", "INTEGER");
    ensureColumn(db, "release_ask_seen", "recognised", "INTEGER");
    ensureColumn(db, "release_ask_held", "picked", "INTEGER");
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

  /** Every request that shares this card: a second ask finds the first one's card still open and joins it. */
  allSeenByEntry(entryId: string): SeenAsk[] {
    return (
      this.#db
        .prepare("SELECT * FROM release_ask_seen WHERE entry_id = ? ORDER BY at")
        .all(entryId) as SeenRow[]
    ).map(toSeen);
  }

  markSeen(ask: SeenAsk): void {
    this.#db
      .prepare(
        "INSERT OR REPLACE INTO release_ask_seen (id, outcome, entry_id, request, at, picked, recognised) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        ask.id,
        ask.outcome,
        ask.entryId ?? null,
        JSON.stringify(ask.request),
        ask.at,
        ask.pickedUpAt ?? null,
        ask.recognised === undefined ? null : ask.recognised ? 1 : 0,
      );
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

  /** Requests refused because the project is not connected yet: they wait for the connection, oldest first. */
  connecting(): SeenAsk[] {
    return (
      this.#db
        .prepare("SELECT * FROM release_ask_seen WHERE outcome = 'connecting' ORDER BY at")
        .all() as SeenRow[]
    ).map(toSeen);
  }

  held(): HeldAsk[] {
    return this.#heldRows("SELECT * FROM release_ask_held ORDER BY n");
  }

  /** The held requests asked before `cutoff`, for the day-old expiry. */
  heldAskedBefore(cutoff: number): HeldAsk[] {
    return this.#heldRows("SELECT * FROM release_ask_held WHERE at < ? ORDER BY n", cutoff);
  }

  heldRow(id: string): HeldAsk | undefined {
    return this.held().find((row) => row.id === id);
  }

  /**
   * Adds to the held list; past twenty the oldest is dropped and the count of what was dropped goes up. Returns the
   * ids that were dropped, so their threads can be told.
   */
  addHeld(ask: HeldAsk): string[] {
    const next =
      (this.#db.prepare("SELECT COALESCE(MAX(n), 0) AS n FROM release_ask_held").get() as { n: number }).n +
      1;
    this.#db
      .prepare(
        "INSERT OR REPLACE INTO release_ask_held (id, request, at, reason, n, picked) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(ask.id, JSON.stringify(ask.request), ask.at, JSON.stringify(ask.reason), next, ask.pickedUpAt);
    const extra = this.held().length - RELEASE_REQUEST_LIMITS.held;
    if (extra <= 0) return [];
    const dropped = (
      this.#db.prepare("SELECT id FROM release_ask_held ORDER BY n LIMIT ?").all(extra) as { id: string }[]
    ).map((row) => row.id);
    for (const id of dropped) this.removeHeld(id);
    this.#setState("dropped", this.droppedHeld() + extra);
    return dropped;
  }

  removeHeld(id: string): void {
    this.#db.prepare("DELETE FROM release_ask_held WHERE id = ?").run(id);
  }

  /** Notes a refused request. Only the time is kept: a refused request is counted, never listed. */
  addRefused(at: number): void {
    this.#db.prepare("INSERT INTO release_ask_refused (at) VALUES (?)").run(at);
    this.#db.prepare("DELETE FROM release_ask_refused WHERE at < ?").run(at - 3 * 24 * 60 * 60 * 1_000);
  }

  /** How many requests were refused since local midnight of the day `now` falls on. */
  refusedToday(now: number): number {
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const row = this.#db
      .prepare("SELECT COUNT(*) AS n FROM release_ask_refused WHERE at >= ? AND at <= ?")
      .get(midnight.getTime(), now) as { n: number };
    return row.n;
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

  #heldRows(sql: string, ...args: number[]): HeldAsk[] {
    return (
      this.#db.prepare(sql).all(...args) as {
        id: string;
        request: string;
        at: number;
        reason: string;
        picked: number | null;
      }[]
    ).map((row) => ({
      id: row.id,
      request: JSON.parse(row.request) as ReleaseRequest,
      at: row.at,
      reason: parseReason(row.reason),
      pickedUpAt: row.picked ?? row.at,
    }));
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
