import {
  KEPT_REPORTERS,
  type Entry,
  type HireRow,
  type JoinRow,
  type LibraryRow,
  type ReleaseRequestRow,
  type Shelf,
} from "./mailbox.ts";

/**
 * The part of a Durable Object's SQLite storage (`ctx.storage.sql`) the relay uses. Written as a small
 * interface so tests can back it with Node's own SQLite, and so the relay needs no Cloudflare type package.
 */
export interface Sql {
  exec(query: string, ...bindings: unknown[]): { toArray(): Record<string, unknown>[] };
}

const num = (value: unknown): number => (typeof value === "number" ? value : Number(value ?? 0));

/**
 * The mailbox's shelf on SQLite: one table of notes, one counter, so a number is never handed out twice, even
 * after old notes are trimmed or the relay restarts, and the shared seed. Every value goes in as a bound parameter.
 */
export class SqlShelf implements Shelf {
  private readonly sql: Sql;

  constructor(sql: Sql) {
    this.sql = sql;
    sql.exec(
      "CREATE TABLE IF NOT EXISTS notes (seq INTEGER PRIMARY KEY, at INTEGER NOT NULL, note TEXT NOT NULL)",
    );
    sql.exec(
      "CREATE TABLE IF NOT EXISTS counter (id INTEGER PRIMARY KEY CHECK (id = 1), last INTEGER NOT NULL)",
    );
    sql.exec("INSERT OR IGNORE INTO counter (id, last) VALUES (1, 0)");
    sql.exec(
      "CREATE TABLE IF NOT EXISTS reporters (hash TEXT PRIMARY KEY, body TEXT NOT NULL, n INTEGER NOT NULL)",
    );
    sql.exec(
      "CREATE TABLE IF NOT EXISTS reporter_note (id INTEGER PRIMARY KEY CHECK (id = 1), body TEXT NOT NULL)",
    );
    sql.exec(
      "CREATE TABLE IF NOT EXISTS rules_note (id INTEGER PRIMARY KEY CHECK (id = 1), body TEXT NOT NULL)",
    );
    // The hired list (new-agents-join-office): a few rows, read only by id, by change number or by status.
    sql.exec(
      "CREATE TABLE IF NOT EXISTS hires (agent_id TEXT PRIMARY KEY, status TEXT NOT NULL, json TEXT NOT NULL, updated_seq INTEGER NOT NULL)",
    );
    sql.exec("CREATE INDEX IF NOT EXISTS hires_seq ON hires (updated_seq)");
    // The owner's agent library (shared-agent-library): at most 40 rows, read by slug or by change number.
    sql.exec(
      "CREATE TABLE IF NOT EXISTS library (slug TEXT PRIMARY KEY, json TEXT NOT NULL, updated_seq INTEGER NOT NULL)",
    );
    sql.exec("CREATE INDEX IF NOT EXISTS library_seq ON library (updated_seq)");
    sql.exec(
      "CREATE TABLE IF NOT EXISTS library_address (id INTEGER PRIMARY KEY CHECK (id = 1), word TEXT NOT NULL)",
    );
    sql.exec("CREATE INDEX IF NOT EXISTS hires_status ON hires (status)");
    // Requests to join (join-with-office-code): at most a handful of rows, read by id, change number or status.
    sql.exec(
      "CREATE TABLE IF NOT EXISTS joins (id TEXT PRIMARY KEY, status TEXT NOT NULL, json TEXT NOT NULL, at INTEGER NOT NULL, updated_seq INTEGER NOT NULL)",
    );
    sql.exec("CREATE INDEX IF NOT EXISTS joins_seq ON joins (updated_seq)");
    sql.exec("CREATE INDEX IF NOT EXISTS joins_status ON joins (status)");
    // Release requests (release-requests): at most a handful of rows, read by id, change number, status or project.
    sql.exec(
      "CREATE TABLE IF NOT EXISTS release_requests (id TEXT PRIMARY KEY, repo TEXT NOT NULL, status TEXT NOT NULL, json TEXT NOT NULL, at INTEGER NOT NULL, updated_seq INTEGER NOT NULL)",
    );
    sql.exec("CREATE INDEX IF NOT EXISTS release_requests_seq ON release_requests (updated_seq)");
    sql.exec("CREATE INDEX IF NOT EXISTS release_requests_status ON release_requests (status, repo)");
    sql.exec("CREATE INDEX IF NOT EXISTS release_requests_at ON release_requests (at)");
    sql.exec("CREATE TABLE IF NOT EXISTS seed (id INTEGER PRIMARY KEY CHECK (id = 1), seed TEXT NOT NULL)");
  }

  seed(): string | undefined {
    const row = this.sql.exec("SELECT seed FROM seed WHERE id = 1").toArray()[0];
    return row === undefined ? undefined : String(row.seed);
  }

  keepSeed(seed: string): string {
    this.sql.exec("INSERT OR IGNORE INTO seed (id, seed) VALUES (1, ?)", seed);
    return this.seed() ?? seed;
  }

  reporter(hash: string): string | undefined {
    const row = this.sql.exec("SELECT body FROM reporters WHERE hash = ?", hash).toArray()[0];
    return row === undefined ? undefined : String(row.body);
  }

  keepReporter(hash: string, body: string): void {
    const newest = num(this.sql.exec("SELECT COALESCE(MAX(n), 0) AS n FROM reporters").toArray()[0]?.n);
    this.sql.exec(
      "INSERT OR REPLACE INTO reporters (hash, body, n) VALUES (?, ?, ?)",
      hash,
      body,
      newest + 1,
    );
    this.sql.exec(
      "DELETE FROM reporters WHERE hash NOT IN (SELECT hash FROM reporters ORDER BY n DESC LIMIT ?)",
      KEPT_REPORTERS,
    );
  }

  currentNote(): string | undefined {
    const row = this.sql.exec("SELECT body FROM reporter_note WHERE id = 1").toArray()[0];
    return row === undefined ? undefined : String(row.body);
  }

  keepCurrentNote(body: string): void {
    this.sql.exec("INSERT OR REPLACE INTO reporter_note (id, body) VALUES (1, ?)", body);
  }

  currentRules(): string | undefined {
    const row = this.sql.exec("SELECT body FROM rules_note WHERE id = 1").toArray()[0];
    return row === undefined ? undefined : String(row.body);
  }

  keepCurrentRules(body: string): void {
    this.sql.exec("INSERT OR REPLACE INTO rules_note (id, body) VALUES (1, ?)", body);
  }

  libraryAgent(slug: string): LibraryRow | undefined {
    const row = this.sql
      .exec("SELECT slug, json, updated_seq FROM library WHERE slug = ?", slug)
      .toArray()[0];
    return row === undefined ? undefined : libraryRow(row);
  }

  libraryAfter(seq: number, limit: number): LibraryRow[] {
    return this.sql
      .exec(
        "SELECT slug, json, updated_seq FROM library WHERE updated_seq > ? ORDER BY updated_seq LIMIT ?",
        seq,
        limit,
      )
      .toArray()
      .map(libraryRow);
  }

  libraryCount(): number {
    return num(this.sql.exec("SELECT COUNT(*) AS n FROM library").toArray()[0]?.n);
  }

  putLibraryAgent(slug: string, record: object): number {
    const last = num(this.sql.exec("SELECT MAX(updated_seq) AS last FROM library").toArray()[0]?.last);
    this.sql.exec(
      "INSERT OR REPLACE INTO library (slug, json, updated_seq) VALUES (?, ?, ?)",
      slug,
      JSON.stringify(record),
      last + 1,
    );
    return last + 1;
  }

  libraryId(): string | undefined {
    const row = this.sql.exec("SELECT word FROM library_address WHERE id = 1").toArray()[0];
    return row === undefined ? undefined : String(row.word);
  }

  keepLibraryId(id: string): void {
    this.sql.exec("INSERT OR REPLACE INTO library_address (id, word) VALUES (1, ?)", id);
  }

  hire(agentId: string): HireRow | undefined {
    const row = this.sql
      .exec("SELECT agent_id, status, json, updated_seq FROM hires WHERE agent_id = ?", agentId)
      .toArray()[0];
    return row === undefined ? undefined : hireRow(row);
  }

  hiresAfter(seq: number, limit: number): HireRow[] {
    return this.sql
      .exec(
        "SELECT agent_id, status, json, updated_seq FROM hires WHERE updated_seq > ? ORDER BY updated_seq LIMIT ?",
        seq,
        limit,
      )
      .toArray()
      .map(hireRow);
  }

  countHires(status: string): number {
    return num(this.sql.exec("SELECT COUNT(*) AS n FROM hires WHERE status = ?", status).toArray()[0]?.n);
  }

  putHire(agentId: string, status: string, record: object): number {
    // MAX of an indexed column is answered from the end of its index: one row looked at, never the table.
    const last = num(this.sql.exec("SELECT MAX(updated_seq) AS last FROM hires").toArray()[0]?.last);
    this.sql.exec(
      "INSERT OR REPLACE INTO hires (agent_id, status, json, updated_seq) VALUES (?, ?, ?, ?)",
      agentId,
      status,
      JSON.stringify(record),
      last + 1,
    );
    return last + 1;
  }

  join(id: string): JoinRow | undefined {
    const row = this.sql
      .exec("SELECT id, status, json, updated_seq FROM joins WHERE id = ?", id)
      .toArray()[0];
    return row === undefined ? undefined : joinRow(row);
  }

  joinsAfter(seq: number, limit: number): JoinRow[] {
    return this.sql
      .exec(
        "SELECT id, status, json, updated_seq FROM joins WHERE updated_seq > ? ORDER BY updated_seq LIMIT ?",
        seq,
        limit,
      )
      .toArray()
      .map(joinRow);
  }

  countJoins(status: string): number {
    return num(this.sql.exec("SELECT COUNT(*) AS n FROM joins WHERE status = ?", status).toArray()[0]?.n);
  }

  putJoin(id: string, status: string, record: JoinRow["record"]): number {
    const last = num(this.sql.exec("SELECT MAX(updated_seq) AS last FROM joins").toArray()[0]?.last);
    this.sql.exec(
      "INSERT OR REPLACE INTO joins (id, status, json, at, updated_seq) VALUES (?, ?, ?, ?, ?)",
      id,
      status,
      JSON.stringify(record),
      record.at,
      last + 1,
    );
    return last + 1;
  }

  expireJoins(before: number): void {
    this.sql.exec("UPDATE joins SET status = 'expired' WHERE status = 'waiting' AND at < ?", before);
  }

  releaseRequest(id: string): ReleaseRequestRow | undefined {
    const row = this.sql
      .exec("SELECT id, status, json, updated_seq FROM release_requests WHERE id = ?", id)
      .toArray()[0];
    return row === undefined ? undefined : releaseRequestRow(row);
  }

  releaseRequestsAfter(seq: number, limit: number): ReleaseRequestRow[] {
    return this.sql
      .exec(
        "SELECT id, status, json, updated_seq FROM release_requests WHERE updated_seq > ? ORDER BY updated_seq LIMIT ?",
        seq,
        limit,
      )
      .toArray()
      .map(releaseRequestRow);
  }

  countReleaseRequests(status: string): number {
    return num(
      this.sql.exec("SELECT COUNT(*) AS n FROM release_requests WHERE status = ?", status).toArray()[0]?.n,
    );
  }

  waitingReleaseRequest(repo: string): string | undefined {
    const row = this.sql
      .exec("SELECT id FROM release_requests WHERE status = 'waiting' AND repo = ? LIMIT 1", repo)
      .toArray()[0];
    return row === undefined ? undefined : String(row.id);
  }

  putReleaseRequest(id: string, status: string, record: ReleaseRequestRow["record"]): number {
    const last = num(
      this.sql.exec("SELECT MAX(updated_seq) AS last FROM release_requests").toArray()[0]?.last,
    );
    this.sql.exec(
      "INSERT OR REPLACE INTO release_requests (id, repo, status, json, at, updated_seq) VALUES (?, ?, ?, ?, ?, ?)",
      id,
      record.request.repo,
      status,
      JSON.stringify(record),
      record.at,
      last + 1,
    );
    return last + 1;
  }

  expireReleaseRequests(before: number): void {
    this.sql.exec(
      "UPDATE release_requests SET status = 'expired' WHERE status = 'waiting' AND at < ?",
      before,
    );
  }

  dropReleaseRequests(before: number): void {
    this.sql.exec("DELETE FROM release_requests WHERE at < ?", before);
  }

  lastSeq(): number {
    return num(this.sql.exec("SELECT last FROM counter WHERE id = 1").toArray()[0]?.last);
  }

  put(entry: Entry): void {
    this.sql.exec(
      "INSERT INTO notes (seq, at, note) VALUES (?, ?, ?)",
      entry.seq,
      entry.at,
      JSON.stringify(entry.note),
    );
    this.sql.exec("UPDATE counter SET last = ? WHERE id = 1", entry.seq);
  }

  after(seq: number, limit: number): Entry[] {
    return this.sql
      .exec("SELECT seq, at, note FROM notes WHERE seq > ? ORDER BY seq LIMIT ?", seq, limit)
      .toArray()
      .map((row) => ({ seq: num(row.seq), at: num(row.at), note: JSON.parse(String(row.note)) as object }));
  }

  /**
   * Drops notes taken before `at`, then the oldest beyond `keep`, without ever reading the whole table: Cloudflare's
   * free plan counts every row SQLite looks at (5 million a day), and this runs on every note added and every ask.
   * Numbers go up one at a time and time only moves forward, so the oldest notes are always the lowest numbers: look
   * at the lowest number, walk up only past notes that are expiring anyway (they are about to be deleted), and cut
   * by number range. Reading cost: a handful of rows when nothing has expired.
   */
  trim(at: number, keep: number): void {
    const lowest = this.sql.exec("SELECT MIN(seq) AS seq FROM notes").toArray()[0]?.seq;
    if (lowest === null || lowest === undefined) return;
    const oldest = num(lowest);

    const young = this.sql
      .exec("SELECT seq FROM notes WHERE seq >= ? AND at >= ? ORDER BY seq LIMIT 1", oldest, at)
      .toArray()[0];
    // Nothing is young enough to keep: everything up to the last number goes.
    const firstKept = young === undefined ? this.lastSeq() + 1 : num(young.seq);
    const firstWithinCount = this.lastSeq() - keep + 1;
    const cut = Math.max(firstKept, firstWithinCount);
    if (cut > oldest) this.sql.exec("DELETE FROM notes WHERE seq < ?", cut);
  }

  size(): number {
    return num(this.sql.exec("SELECT COUNT(*) AS n FROM notes").toArray()[0]?.n);
  }
}

function libraryRow(row: Record<string, unknown>): LibraryRow {
  return {
    slug: String(row.slug),
    record: JSON.parse(String(row.json)) as object,
    seq: num(row.updated_seq),
  };
}

function hireRow(row: Record<string, unknown>): HireRow {
  return {
    agentId: String(row.agent_id),
    status: String(row.status),
    record: JSON.parse(String(row.json)) as object,
    seq: num(row.updated_seq),
  };
}

function joinRow(row: Record<string, unknown>): JoinRow {
  return {
    id: String(row.id),
    status: String(row.status),
    record: JSON.parse(String(row.json)) as JoinRow["record"],
    seq: num(row.updated_seq),
  };
}

function releaseRequestRow(row: Record<string, unknown>): ReleaseRequestRow {
  return {
    id: String(row.id),
    status: String(row.status),
    record: JSON.parse(String(row.json)) as ReleaseRequestRow["record"],
    seq: num(row.updated_seq),
  };
}
