/**
 * The relay's mailbox: notes in, numbered in order; the office asks for "everything after number N". Pure
 * logic over a small storage port (a `Shelf`), so tests use memory and the deployed relay uses its Durable
 * Object's storage. Nothing here knows about HTTP or Cloudflare.
 */
export const MAX_AGE_MS = 24 * 60 * 60 * 1_000;
export const MAX_NOTES = 5_000;
/** At most this many notes in one answer, so the office catches up in pages. */
export const PAGE = 500;
/** Notes per second the relay takes before it says "too fast": room for a full batch from each computer. */
export const PER_SECOND = 40;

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

  reporter(hash: string): string | undefined {
    return this.reporters.get(hash);
  }

  keepReporter(hash: string, body: string): void {
    this.reporters.delete(hash);
    this.reporters.set(hash, body);
    for (const old of [...this.reporters.keys()].slice(0, -KEPT_REPORTERS)) this.reporters.delete(old);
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
}

export type AddResult = "added" | "too-fast";

export class Mailbox {
  private readonly deps: MailboxDeps;
  private windowStart = Number.NEGATIVE_INFINITY;
  private inWindow = 0;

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
}
