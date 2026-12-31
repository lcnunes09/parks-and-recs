/**
 * The relay's mailbox: notes in, numbered in order; the office asks for "everything after number N". Pure
 * logic over a small storage port (a `Shelf`), so tests use memory and the deployed relay uses its Durable
 * Object's storage. Nothing here knows about HTTP or Cloudflare.
 */
import {
  LIBRARY_LIMITS,
  MAX_WAITING,
  type LibraryRecord,
  RELEASE_REQUEST_LIMITS,
  type HireRecord,
  type Introduction,
  type ReleaseRequest,
  type ReleaseRequestStatus,
} from "@parks-and-recs/core";

export const MAX_AGE_MS = 24 * 60 * 60 * 1_000;
export const MAX_NOTES = 5_000;
/** At most this many notes in one answer, so the office catches up in pages. */
export const PAGE = 500;
/** Notes per second the relay takes before it says "too fast": room for a full batch from each computer. */
export const PER_SECOND = 40;
/** Introductions the relay takes in one minute; past it the sender is told to try again shortly. */
export const INTRODUCTIONS_PER_MINUTE = 60;

export interface Entry {
  readonly seq: number;
  /** When the relay took it, in milliseconds since the epoch. */
  readonly at: number;
  readonly note: object;
}

/** Where entries live. The deployed relay implements it with SQLite in a Durable Object. */
export interface Shelf {
  /** The last number handed out, or 0. Kept even after old notes are gone. */
  lastSeq(): number;
  put(entry: Entry): void;
  /** Entries with a number above `seq`, oldest first, at most `limit`. */
  after(seq: number, limit: number): Entry[];
  /** Drops entries taken before `at`, and then the oldest until at most `keep` remain. */
  trim(at: number, keep: number): void;
  size(): number;
  /** The seed every office plays the day from, or undefined before the first office asked. */
  seed(): string | undefined;
  /** Keeps `seed` unless one is already kept, and returns the one kept, so two first asks agree. */
  keepSeed(seed: string): string;
  /** A kept cloud reporter bundle by its checksum, or undefined. */
  reporter(hash: string): string | undefined;
  /** Keeps a bundle under its checksum; only the newest few are kept. */
  keepReporter(hash: string, body: string): void;
  /** The signed note of the current reporter, exactly as it was put in, or undefined before the first. */
  currentNote(): string | undefined;
  /** Keeps the signed note, replacing the one before. */
  keepCurrentNote(body: string): void;
  /** The signed rules document (projects-fetch-rules-themselves), exactly as put in, or undefined before the first. */
  currentRules(): string | undefined;
  /** Keeps the signed rules, replacing the ones before. */
  keepCurrentRules(body: string): void;
  /** One agent's row, by its id (a keyed read). */
  hire(agentId: string): HireRow | undefined;
  /** Rows changed after number `seq`, oldest change first, at most `limit` (an indexed read). */
  hiresAfter(seq: number, limit: number): HireRow[];
  /** How many rows have this status (an indexed read). */
  countHires(status: string): number;
  /** Stores a row under its id with the next change number, and returns that number. */
  putHire(agentId: string, status: string, record: object): number;
  /** One shared agent's row, by its address word (a keyed read). */
  libraryAgent(slug: string): LibraryRow | undefined;
  /** Rows changed after number `seq`, oldest change first, at most `limit` (an indexed read). */
  libraryAfter(seq: number, limit: number): LibraryRow[];
  /** How many agents are kept. */
  libraryCount(): number;
  /** Stores a row under its address word with the next change number, and returns that number. */
  putLibraryAgent(slug: string, record: object): number;
  /** The unlisted word the shared address is made from, or undefined before the first ask. */
  libraryId(): string | undefined;
  /** Keeps the word, replacing any earlier one. */
  keepLibraryId(id: string): void;
  /** One request to join, by its id (a keyed read). */
  join(id: string): JoinRow | undefined;
  /** Requests changed after number `seq`, oldest change first, at most `limit`. */
  joinsAfter(seq: number, limit: number): JoinRow[];
  /** How many requests have this status (an indexed read). */
  countJoins(status: string): number;
  /** Stores a request under its id with the next change number, and returns that number. */
  putJoin(id: string, status: string, record: JoinRow["record"]): number;
  /** Marks waiting requests asked before `before` as expired, so they stop taking a place. */
  expireJoins(before: number): void;
  /** One release request, by its id (a keyed read). */
  releaseRequest(id: string): ReleaseRequestRow | undefined;
  /** Release requests changed after number `seq`, oldest change first, at most `limit` (an indexed read). */
  releaseRequestsAfter(seq: number, limit: number): ReleaseRequestRow[];
  /** How many requests have this status (an indexed read). */
  countReleaseRequests(status: string): number;
  /** The id of the waiting request for this project, if any (an indexed read). */
  waitingReleaseRequest(repo: string): string | undefined;
  /** Stores a request under its id with the next change number, and returns that number. */
  putReleaseRequest(id: string, status: string, record: ReleaseRequestRow["record"]): number;
  /** Marks waiting requests asked before `before` as expired, so they stop taking a place. */
  expireReleaseRequests(before: number): void;
  /** Drops requests asked before `before`, whatever their status. */
  dropReleaseRequests(before: number): void;
}

/** One release request (release-requests): what was asked, when, and what became of it. Never holds notes. */
export interface ReleaseRequestRow {
  readonly id: string;
  /** One of the closed list of status words. */
  readonly status: string;
  readonly record: {
    readonly request: ReleaseRequest;
    readonly at: number;
    readonly reason?: string;
    readonly link?: string;
  };
  readonly seq: number;
}

/** One request to join the office (join-with-office-code): who asked, when, and the answer once there is one. */
export interface JoinRow {
  readonly id: string;
  /** waiting, approved, refused or expired */
  readonly status: string;
  readonly record: {
    readonly name: string;
    readonly publicKey: string;
    readonly at: number;
    readonly sealed?: string;
  };
  readonly seq: number;
}

/** One agent's row in the hired list: its status, the stored record and the number of its latest change. */
export interface HireRow {
  readonly agentId: string;
  readonly status: string;
  readonly record: object;
  readonly seq: number;
}

/** One agent in the owner's library: the stored record and the number of its latest change. */
export interface LibraryRow {
  readonly slug: string;
  readonly record: object;
  readonly seq: number;
}

/** How many reporter bundles the relay keeps (the current one, and a couple of older ones for a slow rollout). */
export const KEPT_REPORTERS = 3;

export class MemoryShelf implements Shelf {
  private entries: Entry[] = [];
  private last = 0;
  private kept: string | undefined;

  seed(): string | undefined {
    return this.kept;
  }

  keepSeed(seed: string): string {
    this.kept ??= seed;
    return this.kept;
  }

  private readonly reporters = new Map<string, string>();
  private note: string | undefined;

  currentNote(): string | undefined {
    return this.note;
  }

  keepCurrentNote(body: string): void {
    this.note = body;
  }

  private rules: string | undefined;

  currentRules(): string | undefined {
    return this.rules;
  }

  keepCurrentRules(body: string): void {
    this.rules = body;
  }

  reporter(hash: string): string | undefined {
    return this.reporters.get(hash);
  }

  keepReporter(hash: string, body: string): void {
    this.reporters.delete(hash);
    this.reporters.set(hash, body);
    for (const old of [...this.reporters.keys()].slice(0, -KEPT_REPORTERS)) this.reporters.delete(old);
  }

  private readonly hireRows = new Map<string, HireRow>();
  private hireSeq = 0;

  hire(agentId: string): HireRow | undefined {
    return this.hireRows.get(agentId);
  }

  hiresAfter(seq: number, limit: number): HireRow[] {
    return [...this.hireRows.values()]
      .filter((row) => row.seq > seq)
      .sort((a, b) => a.seq - b.seq)
      .slice(0, limit);
  }

  countHires(status: string): number {
    return [...this.hireRows.values()].filter((row) => row.status === status).length;
  }

  putHire(agentId: string, status: string, record: object): number {
    this.hireSeq += 1;
    this.hireRows.set(agentId, { agentId, status, record, seq: this.hireSeq });
    return this.hireSeq;
  }

  private readonly libraryRows = new Map<string, LibraryRow>();
  private librarySeq = 0;
  private libraryWord: string | undefined;

  libraryAgent(slug: string): LibraryRow | undefined {
    return this.libraryRows.get(slug);
  }

  libraryAfter(seq: number, limit: number): LibraryRow[] {
    return [...this.libraryRows.values()]
      .filter((row) => row.seq > seq)
      .sort((a, b) => a.seq - b.seq)
      .slice(0, limit);
  }

  libraryCount(): number {
    return this.libraryRows.size;
  }

  putLibraryAgent(slug: string, record: object): number {
    this.librarySeq += 1;
    this.libraryRows.set(slug, { slug, record, seq: this.librarySeq });
    return this.librarySeq;
  }

  libraryId(): string | undefined {
    return this.libraryWord;
  }

  keepLibraryId(id: string): void {
    this.libraryWord = id;
  }

  private readonly joinRows = new Map<string, JoinRow>();
  private joinSeq = 0;

  join(id: string): JoinRow | undefined {
    return this.joinRows.get(id);
  }

  joinsAfter(seq: number, limit: number): JoinRow[] {
    return [...this.joinRows.values()]
      .filter((row) => row.seq > seq)
      .sort((a, b) => a.seq - b.seq)
      .slice(0, limit);
  }

  countJoins(status: string): number {
    return [...this.joinRows.values()].filter((row) => row.status === status).length;
  }

  putJoin(id: string, status: string, record: JoinRow["record"]): number {
    this.joinSeq += 1;
    this.joinRows.set(id, { id, status, record, seq: this.joinSeq });
    return this.joinSeq;
  }

  expireJoins(before: number): void {
    for (const [id, row] of this.joinRows)
      if (row.status === "waiting" && row.record.at < before)
        this.joinRows.set(id, { ...row, status: "expired" });
  }

  private readonly requestRows = new Map<string, ReleaseRequestRow>();
  private requestSeq = 0;

  releaseRequest(id: string): ReleaseRequestRow | undefined {
    return this.requestRows.get(id);
  }

  releaseRequestsAfter(seq: number, limit: number): ReleaseRequestRow[] {
    return [...this.requestRows.values()]
      .filter((row) => row.seq > seq)
      .sort((a, b) => a.seq - b.seq)
      .slice(0, limit);
  }

  countReleaseRequests(status: string): number {
    return [...this.requestRows.values()].filter((row) => row.status === status).length;
  }

  waitingReleaseRequest(repo: string): string | undefined {
    return [...this.requestRows.values()].find(
      (row) => row.status === "waiting" && row.record.request.repo === repo,
    )?.id;
  }

  putReleaseRequest(id: string, status: string, record: ReleaseRequestRow["record"]): number {
    this.requestSeq += 1;
    this.requestRows.set(id, { id, status, record, seq: this.requestSeq });
    return this.requestSeq;
  }

  expireReleaseRequests(before: number): void {
    for (const [id, row] of this.requestRows)
      if (row.status === "waiting" && row.record.at < before)
        this.requestRows.set(id, { ...row, status: "expired" });
  }

  dropReleaseRequests(before: number): void {
    for (const [id, row] of this.requestRows) if (row.record.at < before) this.requestRows.delete(id);
  }

  lastSeq(): number {
    return this.last;
  }

  put(entry: Entry): void {
    this.entries.push(entry);
    this.last = entry.seq;
  }

  after(seq: number, limit: number): Entry[] {
    return this.entries.filter((entry) => entry.seq > seq).slice(0, limit);
  }

  trim(at: number, keep: number): void {
    this.entries = this.entries.filter((entry) => entry.at >= at).slice(-keep);
  }

  size(): number {
    return this.entries.length;
  }
}

export interface MailboxDeps {
  readonly shelf: Shelf;
  readonly now: () => number;
  /** Makes the shared seed the first time an office asks. Left out, a random one. */
  readonly newSeed?: () => string;
  /** Called once after each accepted request, with the number of the newest note (cloud-status-in-real-time). */
  readonly onAdded?: (seq: number) => void;
  /** Called after each change to the hired list, with the newest change number (new-agents-join-office). */
  readonly onHiresChanged?: (seq: number) => void;
  /** Makes the id of a release request. Left out, a random one (32 hex digits). */
  readonly newId?: () => string;
  /** Called after each change to the release requests, with the newest change number (release-requests). */
  readonly onReleaseRequestsChanged?: (seq: number) => void;
}

/** Release requests are kept for a week at most, then dropped on the next write. */
export const RELEASE_REQUEST_KEPT_MS = 7 * 24 * 60 * 60 * 1_000;
export type AskReleaseResult =
  { readonly result: "taken"; readonly id: string } | { readonly result: "too-many-waiting" };
export type ReleaseAnswerResult = "saved" | "not-found" | "not-allowed";
/** The words the owner's office may write back. "waiting" belongs to the relay; "expired" and "replaced" it also writes itself for lapsed or newer requests. */
export const OFFICE_RELEASE_STATUSES: readonly ReleaseRequestStatus[] = [
  "card-open",
  "released",
  "not-now",
  "held",
  "dismissed",
  "stopped",
  "refused",
  "already-published",
  "accepted",
  // What became of a card (clean-up-stale-release-cards). A request the relay already closed cannot be answered.
  "replaced",
  "superseded",
  "expired",
];

/** Why an introduction was not taken. */
/** Waiting requests to join at once, and how long one may wait for an answer. */
export const JOIN_LIMITS = { waiting: 5, lapseMs: 24 * 60 * 60 * 1_000 } as const;
export type KnockResult = "taken" | "too-many-waiting" | "known";
export type JoinAnswerResult = "saved" | "not-found" | "not-allowed";

export type IntroduceResult = "taken" | "already-known" | "too-fast" | "too-many-waiting";
/** Why the owner's answer was not kept. */
export type AnswerResult = "saved" | "not-found" | "not-allowed";

export type AddResult = "added" | "too-fast";

export class Mailbox {
  private readonly deps: MailboxDeps;
  private windowStart = Number.NEGATIVE_INFINITY;
  private inWindow = 0;
  private introWindowStart = Number.NEGATIVE_INFINITY;
  private introductions = 0;

  constructor(deps: MailboxDeps) {
    this.deps = deps;
  }

  /** Takes one note, or a computer's batch, whole or not at all, so a refused batch can simply be sent again. */
  add(...notes: object[]): AddResult {
    const now = this.deps.now();
    if (now - this.windowStart >= 1_000) {
      this.windowStart = now;
      this.inWindow = 0;
    }
    if (this.inWindow + notes.length > PER_SECOND) return "too-fast";
    this.inWindow += notes.length;

    const { shelf } = this.deps;
    for (const note of notes) shelf.put({ seq: shelf.lastSeq() + 1, at: now, note });
    shelf.trim(now - MAX_AGE_MS + 1, MAX_NOTES);
    this.deps.onAdded?.(shelf.lastSeq());
    return "added";
  }

  /** A kept cloud reporter bundle, by its checksum. */
  reporter(hash: string): string | undefined {
    return this.deps.shelf.reporter(hash);
  }

  /** Keeps a cloud reporter bundle under its checksum. */
  keepReporter(hash: string, body: string): void {
    this.deps.shelf.keepReporter(hash, body);
  }

  /** The signed note of the current reporter (automatic-updates), as text. */
  currentReporterNote(): string | undefined {
    return this.deps.shelf.currentNote();
  }

  keepCurrentReporterNote(body: string): void {
    this.deps.shelf.keepCurrentNote(body);
  }

  /** The signed rules document, as text. */
  currentRules(): string | undefined {
    return this.deps.shelf.currentRules();
  }

  keepCurrentRules(body: string): void {
    this.deps.shelf.keepCurrentRules(body);
  }

  after(seq: number): Entry[] {
    this.deps.shelf.trim(this.deps.now() - MAX_AGE_MS + 1, MAX_NOTES);
    return this.deps.shelf.after(seq, PAGE);
  }

  size(): number {
    return this.deps.shelf.size();
  }

  /**
   * The seed every one of your offices plays today's life from (continuous-office), made once and kept. It is
   * random and says nothing about your work; it only makes every computer's day the same.
   */
  seed(): string {
    const { shelf, newSeed = () => crypto.randomUUID() } = this.deps;
    return shelf.seed() ?? shelf.keepSeed(newSeed());
  }

  /**
   * Keeps an introduction as a waiting request (new-agents-join-office). It never makes a hire: only the owner's
   * answer does. A waiting request from the same agent is replaced; at most MAX_WAITING wait at once, plus a
   * per-minute speed limit.
   */
  introduce(introduction: Introduction): IntroduceResult {
    const { shelf } = this.deps;
    const existing = shelf.hire(introduction.agentId);
    if (existing !== undefined && (existing.status === "hired" || existing.status === "retired"))
      return "already-known";
    // Per-minute protection against a flood and waiting-queue cap. Only new requests count; what is already held is never touched.
    const now = this.deps.now();
    if (existing?.status !== "pending") {
      if (shelf.countHires("pending") >= MAX_WAITING) return "too-many-waiting";
      if (now - this.introWindowStart >= 60_000) {
        this.introWindowStart = now;
        this.introductions = 0;
      }
      if (this.introductions >= INTRODUCTIONS_PER_MINUTE) return "too-fast";
      this.introductions += 1;
    }
    const record: HireRecord = {
      agentId: introduction.agentId,
      status: "pending",
      name: introduction.name ?? introduction.title ?? introduction.agentId,
      introduction,
      funBudget: false,
    };
    this.deps.onHiresChanged?.(shelf.putHire(introduction.agentId, "pending", record));
    return "taken";
  }

  /**
   * The owner's answer (hire, decline, let go, rename, new look). The creator's words stay as it first said them,
   * and a hire cannot be made from nothing: the agent must have introduced itself.
   */
  answer(record: HireRecord): AnswerResult {
    const { shelf } = this.deps;
    const existing = shelf.hire(record.agentId);
    if (existing === undefined) return "not-found";
    const stored = (existing.record as HireRecord).introduction;
    if (existing.status === "declined") return "not-allowed";
    if (record.status === "pending" && existing.status !== "pending") return "not-allowed";
    this.deps.onHiresChanged?.(
      shelf.putHire(record.agentId, record.status, { ...record, introduction: stored }),
    );
    return "saved";
  }

  hiresAfter(seq: number): HireRow[] {
    return this.deps.shelf.hiresAfter(seq, PAGE);
  }

  /**
   * Keeps an agent of the owner's library (shared-agent-library). The newest change wins per agent: a higher version,
   * or the same version changed later. At most 40 agents; a change to one already kept is always allowed.
   */
  keepLibraryAgent(record: LibraryRecord): "saved" | "older" | "too-many" {
    const { shelf } = this.deps;
    const kept = shelf.libraryAgent(record.slug)?.record as LibraryRecord | undefined;
    if (kept === undefined && shelf.libraryCount() >= LIBRARY_LIMITS.agents) return "too-many";
    if (
      kept !== undefined &&
      (record.version < kept.version ||
        (record.version === kept.version && record.changedAt <= kept.changedAt))
    )
      return "older";
    shelf.putLibraryAgent(record.slug, record);
    return "saved";
  }

  libraryAfter(seq: number): LibraryRow[] {
    return this.deps.shelf.libraryAfter(seq, LIBRARY_LIMITS.agents);
  }

  /** The agents anyone with the address may read: shared ones only. */
  sharedLibrary(): LibraryRecord[] {
    return this.deps.shelf
      .libraryAfter(0, LIBRARY_LIMITS.agents)
      .map((row) => row.record as LibraryRecord)
      .filter((record) => record.shared);
  }

  /** The address word if one was ever made. A public read never makes one. */
  knownLibraryAddress(): string | undefined {
    return this.deps.shelf.libraryId();
  }

  /** The address word. Made on the first ask and kept; `replace` makes a new one and the old stops working. */
  libraryAddress(make: () => string, replace = false): string {
    const { shelf } = this.deps;
    const kept = shelf.libraryId();
    if (kept !== undefined && !replace) return kept;
    const made = make();
    shelf.keepLibraryId(made);
    return made;
  }

  /**
   * A computer with the office code asks to join (join-with-office-code). It only ever makes a waiting request; it
   * never gets a key. At most five wait, and a request lapses after a day.
   */
  knock(id: string, name: string, publicKey: string): KnockResult {
    const { shelf, now } = this.deps;
    if (shelf.join(id) !== undefined) return "known";
    shelf.expireJoins(now() - JOIN_LIMITS.lapseMs);
    if (shelf.countJoins("waiting") >= JOIN_LIMITS.waiting) return "too-many-waiting";
    shelf.putJoin(id, "waiting", { name, publicKey, at: now() });
    return "taken";
  }

  /** A request as it stands now: a waiting one older than a day is expired. */
  joinStatus(id: string): JoinRow | undefined {
    const { shelf, now } = this.deps;
    const row = shelf.join(id);
    if (row?.status === "waiting" && row.record.at < now() - JOIN_LIMITS.lapseMs)
      return { ...row, status: "expired" };
    return row;
  }

  /** The owner's answer. Only a waiting request can be answered, once. `sealed` is the keys, sealed for the asker. */
  answerJoin(id: string, status: "approved" | "refused", sealed?: string): JoinAnswerResult {
    const { shelf } = this.deps;
    const row = this.joinStatus(id);
    if (row === undefined) return "not-found";
    if (row.status !== "waiting") return "not-allowed";
    shelf.putJoin(id, status, { ...row.record, ...(sealed !== undefined ? { sealed } : {}) });
    return "saved";
  }

  joinsAfter(seq: number): JoinRow[] {
    return this.deps.shelf.joinsAfter(seq, PAGE);
  }

  /**
   * Keeps a release request as a waiting one (release-requests). It never opens anything: only the owner's office
   * does, and only her press publishes. A waiting request for the same project is replaced by the newer one; at most
   * five wait, and a request lapses after a day.
   */
  askRelease(request: ReleaseRequest): AskReleaseResult {
    const { shelf, now, newId = () => randomHex() } = this.deps;
    shelf.expireReleaseRequests(now() - RELEASE_REQUEST_LIMITS.lapseMs);
    shelf.dropReleaseRequests(now() - RELEASE_REQUEST_KEPT_MS);
    const older = shelf.waitingReleaseRequest(request.repo);
    if (older === undefined && shelf.countReleaseRequests("waiting") >= RELEASE_REQUEST_LIMITS.waiting)
      return { result: "too-many-waiting" };
    if (older !== undefined) {
      const row = shelf.releaseRequest(older);
      if (row !== undefined) shelf.putReleaseRequest(older, "replaced", row.record);
    }
    const id = newId();
    const seq = shelf.putReleaseRequest(id, "waiting", { request, at: now() });
    this.deps.onReleaseRequestsChanged?.(seq);
    return { result: "taken", id };
  }

  /** A request as it stands now: a waiting one older than a day reads as expired. */
  releaseRequestStatus(id: string): ReleaseRequestRow | undefined {
    const { shelf, now } = this.deps;
    const row = shelf.releaseRequest(id);
    if (row?.status === "waiting" && row.record.at < now() - RELEASE_REQUEST_LIMITS.lapseMs)
      return { ...row, status: "expired" };
    return row;
  }

  /** The owner's office writes back what became of a request. A lapsed or replaced request cannot be answered. */
  answerReleaseRequest(
    id: string,
    status: ReleaseRequestStatus,
    extra: { reason?: string; link?: string },
  ): ReleaseAnswerResult {
    const row = this.releaseRequestStatus(id);
    if (row === undefined) return "not-found";
    if (row.status === "expired" || row.status === "replaced") return "not-allowed";
    const { reason: _r, link: _l, ...kept } = row.record;
    const seq = this.deps.shelf.putReleaseRequest(id, status, { ...kept, ...extra });
    this.deps.onReleaseRequestsChanged?.(seq);
    return "saved";
  }

  releaseRequestsAfter(seq: number): ReleaseRequestRow[] {
    return this.deps.shelf
      .releaseRequestsAfter(seq, PAGE)
      .map((row) => this.releaseRequestStatus(row.id) ?? row);
  }
}

const randomHex = (): string =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
