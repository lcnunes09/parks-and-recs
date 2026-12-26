import {
  looksLikeSecret,
  threadUrl,
  ROLE_NAMES,
  ROLE_TAGS,
  parseReleaseRequest,
  RELEASE_REQUEST_LIMITS,
  type ReleaseRequest,
  type ReleaseRequestStatus,
} from "@parks-and-recs/core";
import type { SeenAsk, SqliteAskBook } from "./ask-book.ts";
import type { MissingPiece } from "./connection-pieces.ts";
import { type AskOutcome, decideAsk, type HeldReason, type KnownThread } from "./ask-checks.ts";
import type { HistoryEntry } from "./history.ts";
import type { AskedBy, ReleaseEntry } from "./release-desk.ts";

/** One request as the relay lists it. The relay is not trusted: `request` is parsed again here. */
export interface RelayAsk {
  readonly seq: number;
  readonly id: string;
  readonly status: string;
  /** When the relay took the request, in milliseconds since the epoch. */
  readonly at: number;
  readonly request: unknown;
}

/** One request in the "Asked, not recognised" list, as a window shows it. Every text is plain, never markup. */
export interface HeldView {
  readonly id: string;
  readonly repo: string;
  readonly version?: string;
  /** The session id the request claims to come from. */
  readonly thread: string;
  readonly role: string;
  readonly at: number;
  /** Why the office did not recognise it, as one of three codes (the window words them itself). */
  readonly reason: HeldReason;
  /** What the thread wrote about itself. Unchecked: shown as "said by the thread". */
  readonly line?: string;
}

export interface ReleaseAsksDeps {
  readonly book: SqliteAskBook;
  readonly now: () => number;
  /** Whether Rosa may release this project. */
  readonly connected: (repo: string) => boolean;
  /** What the office has heard from a thread (never what it said). */
  readonly thread: (sessionId: string) => KnownThread | undefined;
  /** The card open for a project, if any. */
  readonly openCard: (repo: string) => string | undefined;
  /** Whether a card still exists on the desk. */
  readonly cardExists: (entryId: string) => boolean;
  /** Opens the Release card (the same path the owner's own computer uses). */
  readonly open: (request: { repo: string; version?: string; askedBy: AskedBy }) => Promise<ReleaseEntry>;
  /** Tells the relay what became of a request. Rejects when the relay cannot be reached. */
  readonly answer: (
    id: string,
    status: ReleaseRequestStatus,
    extra: { reason?: string; link?: string; missing?: MissingPiece },
  ) => Promise<void>;
  /** The version on the card open for a project, if any. */
  readonly openCardVersion?: (repo: string) => string | undefined;
  /** Reads the checks of an open card again (a resend). Left out, a resend only says the card is open. */
  readonly refresh?: (entryId: string) => Promise<ReleaseEntry | undefined>;
  /** Whether a version is already out in a project. Left out, nothing is (and nothing closes by itself). */
  readonly settled?: (repo: string, version: string) => boolean;
  readonly say?: (text: string) => void;
  /** Writes a quiet line into the release board's history (an expired or dismissed request). */
  readonly history?: (entry: HistoryEntry) => void;
}

/** What a request claimed, in plain words for a history line: its role and the first six characters of its id. */
const claimWords = (request: ReleaseRequest): string => {
  const skill = ROLE_TAGS.get(request.role)?.skill;
  const role = (skill === undefined ? undefined : ROLE_NAMES.get(skill)) ?? "a role";
  return `claimed ${role} · thread ${request.sessionId.slice(0, 6)}`;
};

/** A short, plain, secret-free reason for the asker; nothing when there is none worth sending. */
function plainReason(text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  const plain = text.replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 140);
  return plain === "" || looksLikeSecret(plain) ? undefined : plain;
}

/** The status word and extras a card's state means for its asker. */
function statusOf(entry: ReleaseEntry): { status: ReleaseRequestStatus; reason?: string; link?: string } {
  if (entry.settled !== undefined)
    return {
      status: "already-published",
      ...(entry.settled.link === undefined ? {} : { link: entry.settled.link }),
    };
  if (entry.state === "done")
    return { status: "released", ...(entry.link === undefined ? {} : { link: entry.link }) };
  if (entry.state === "held") return { status: "not-now" };
  if (entry.state === "stopped") {
    const reason = plainReason(entry.reason);
    return { status: "stopped", ...(reason === undefined ? {} : { reason }) };
  }
  return { status: "card-open" };
}

/**
 * Release requests that came through the relay (release-requests). It picks up each waiting request once, runs the
 * office's own checks, opens the Release card for a good one, holds a stranger aside, and tells the asker what
 * became of it with public facts only. It never publishes and never approves: opening a card is not an approval,
 * and only the owner's press in a window publishes.
 */
export class ReleaseAsks {
  readonly #deps: ReleaseAsksDeps;
  #told = false;

  constructor(deps: ReleaseAsksDeps) {
    this.#deps = deps;
  }

  /** The requests waiting for the owner to look at, oldest first. */
  held(): HeldView[] {
    return this.#deps.book.held().map(({ id, request, at, reason }) => ({
      id,
      repo: request.repo,
      ...(request.version === undefined ? {} : { version: request.version }),
      thread: request.sessionId,
      role: request.role,
      at,
      reason,
      ...(request.line === undefined ? {} : { line: request.line }),
    }));
  }

  /** How many held requests were dropped because the list is full. */
  heldDropped(): number {
    return this.#deps.book.droppedHeld();
  }

  /** How many requests were refused today (since local midnight). They are counted, never listed. */
  refusedToday(): number {
    return this.#deps.book.refusedToday(this.#deps.now());
  }

  /** Held requests more than a day old leave the list: a quiet history line, and the asker is told. */
  async expireHeld(): Promise<number> {
    const { book, now } = this.#deps;
    const old = book.heldAskedBefore(now() - RELEASE_REQUEST_LIMITS.lapseMs);
    for (const held of old) await this.#expire(held.id, held.request, held.at);
    return old.length;
  }

  /**
   * Held requests whose version has since gone out leave the list by themselves: no line, no sound, counted as
   * refused, and the asker is told the version is already published.
   */
  async closeSettled(): Promise<number> {
    const { book, now, settled } = this.#deps;
    if (settled === undefined) return 0;
    const out = book
      .held()
      .filter(
        (held) => held.request.version !== undefined && settled(held.request.repo, held.request.version),
      );
    for (const held of out) {
      book.removeHeld(held.id);
      book.setOutcome(held.id, "already-published");
      book.addRefused(now());
      await this.#tell(held.id, "already-published", {});
    }
    return out.length;
  }

  /** Handles the waiting requests the relay listed, one at a time and each once. */
  async take(rows: readonly RelayAsk[]): Promise<void> {
    for (const row of rows) {
      if (row.status !== "waiting" || this.#deps.book.seen(row.id) !== undefined) continue;
      await this.#handle(row);
    }
  }

  /** The owner pressed "Open the card anyway" on a held request. */
  async openAnyway(id: string): Promise<void> {
    const held = this.#deps.book.heldRow(id);
    if (held === undefined) return;
    this.#deps.book.removeHeld(id);
    if (this.#deps.now() - held.at > RELEASE_REQUEST_LIMITS.lapseMs) {
      await this.#expire(id, held.request, held.at);
      return;
    }
    await this.#openCard(id, held.request, held.at, held.pickedUpAt, false);
  }

  /** The owner dismissed a held request. */
  async dismiss(id: string): Promise<void> {
    const held = this.#deps.book.heldRow(id);
    if (held === undefined) return;
    this.#deps.book.removeHeld(id);
    this.#deps.book.setOutcome(id, "dismissed");
    this.#deps.history?.({
      action: "request",
      repo: held.request.repo,
      ...(held.request.version === undefined ? {} : { version: held.request.version }),
      result: "dismissed",
      reason: claimWords(held.request),
      askedAt: held.at,
    });
    await this.#tell(id, "dismissed", {});
  }

  async #expire(id: string, request: ReleaseRequest, askedAt: number): Promise<void> {
    this.#deps.book.removeHeld(id);
    this.#deps.book.setOutcome(id, "expired");
    this.#deps.history?.({
      action: "request",
      repo: request.repo,
      ...(request.version === undefined ? {} : { version: request.version }),
      result: "expired",
      askedAt,
    });
    await this.#tell(id, "expired", {});
  }

  /** A card changed (the owner pressed something, or it was checked again): tell its asker, if a request opened it. */
  async entryChanged(entry: ReleaseEntry): Promise<void> {
    // Every request that shares the card hears of the change, and none is left "open" to be brought back later.
    const { status, ...extra } = statusOf(entry);
    for (const seen of this.#deps.book.allSeenByEntry(entry.id)) {
      if (status === "not-now" && entry.version !== "")
        this.#deps.book.rememberNotNow(entry.repo, entry.version, this.#deps.now());
      if (seen.outcome === status) continue;
      this.#deps.book.setOutcome(seen.id, status);
      await this.#tell(seen.id, status, extra);
    }
  }

  async #refresh(entryId: string): Promise<ReleaseEntry | undefined> {
    try {
      return await this.#deps.refresh?.(entryId);
    } catch {
      return undefined;
    }
  }

  /**
   * A card left the desk without a press (replaced, superseded or expired): every request on it reads the word, a
   * short fixed reason, and for "superseded" the public link of the version that went out. Nothing private.
   */
  async entryClosed(
    entry: ReleaseEntry,
    reason: "replaced" | "superseded" | "expired",
    link?: string,
  ): Promise<void> {
    const words = new Map([
      ["replaced", "a newer request took its place"],
      ["superseded", "a newer version went out"],
      ["expired", "stopped with no action for 3 days"],
    ]);
    for (const seen of this.#deps.book.allSeenByEntry(entry.id)) {
      this.#deps.book.setOutcome(seen.id, reason);
      await this.#tell(seen.id, reason, {
        reason: words.get(reason) ?? reason,
        ...(reason === "superseded" && link !== undefined ? { link } : {}),
      });
    }
  }

  /** After a restart the desk is empty: open again the cards of requests that were still waiting for the owner. */
  async recover(): Promise<void> {
    const { book, now } = this.#deps;
    const toReopen = book
      .withCards()
      .filter(
        (seen) =>
          now() - seen.at <= RELEASE_REQUEST_LIMITS.lapseMs &&
          !(seen.entryId !== undefined && this.#deps.cardExists(seen.entryId)),
      );
    // One live card per project: only the newest request of a project comes back. An older one asked for the same
    // version (or any) joins that card, and one for another version reads "replaced", as it would have live.
    const newest = new Map<string, SeenAsk>();
    for (const seen of toReopen) {
      const current = newest.get(seen.request.repo);
      if (current === undefined || seen.at >= current.at) newest.set(seen.request.repo, seen);
    }
    for (const seen of newest.values()) await this.#reopen(seen);
    for (const seen of toReopen) {
      const winner = newest.get(seen.request.repo);
      if (winner === undefined || winner.id === seen.id) continue;
      const sameCard = seen.request.version === undefined || seen.request.version === winner.request.version;
      const entryId = book.seen(winner.id)?.entryId;
      if (sameCard && entryId !== undefined)
        book.setOutcome(seen.id, book.seen(winner.id)?.outcome ?? "card-open", entryId);
      else {
        book.setOutcome(seen.id, "replaced");
        await this.#tell(seen.id, "replaced", { reason: "a newer request took its place" });
      }
    }
  }

  async #handle(row: RelayAsk): Promise<void> {
    const { book, now } = this.#deps;
    const parsed = parseReleaseRequest(row.request);
    if (!parsed.ok) {
      book.markSeen({ id: row.id, outcome: "refused", request: fallbackRequest, at: row.at });
      book.addRefused(now());
      await this.#tell(row.id, "refused", { reason: "the request is not valid" });
      return;
    }
    const { request } = parsed;
    const outcome = this.#decide(request, row.at);
    if (outcome.kind === "already-published") {
      book.markSeen({ id: row.id, outcome: "already-published", request, at: row.at });
      book.addRefused(now());
      return this.#tell(row.id, "already-published", {});
    }
    if (outcome.kind === "expired") {
      book.markSeen({ id: row.id, outcome: "expired", request, at: row.at });
      this.#deps.history?.({
        action: "request",
        repo: request.repo,
        ...(request.version === undefined ? {} : { version: request.version }),
        result: "expired",
        askedAt: row.at,
      });
      return this.#tell(row.id, "expired", {});
    }
    if (outcome.kind === "refused" || outcome.kind === "not-now") {
      book.markSeen({ id: row.id, outcome: outcome.kind, request, at: row.at });
      if (outcome.kind === "refused") book.addRefused(now());
      return this.#tell(row.id, outcome.kind, {
        reason: outcome.reason,
        ...(outcome.kind === "refused" && outcome.missing !== undefined ? { missing: outcome.missing } : {}),
      });
    }
    if (outcome.kind === "held") {
      book.markSeen({ id: row.id, outcome: "held", request, at: row.at });
      const dropped = book.addHeld({
        id: row.id,
        request,
        at: row.at,
        reason: outcome.reason,
        pickedUpAt: now(),
      });
      this.#deps.say?.("A release request from a thread I do not recognise is waiting in the held list.");
      // The asker reads only "held": a wrong guess teaches nothing. Requests the full list pushed out are told so.
      for (const id of dropped) {
        book.setOutcome(id, "dismissed");
        await this.#tell(id, "dismissed", {});
      }
      return this.#tell(row.id, "held", {});
    }
    if (outcome.kind === "already-open") {
      // A resend reuses the card: its checks are read again and every request on it hears the result.
      const refreshed = await this.#refresh(outcome.entryId);
      const { status, ...extra } =
        refreshed === undefined ? { status: "card-open" as const } : statusOf(refreshed);
      book.markSeen({ id: row.id, outcome: status, entryId: outcome.entryId, request, at: row.at });
      if (refreshed !== undefined) await this.entryChanged(refreshed);
      return this.#tell(row.id, status, extra);
    }
    await this.#openCard(row.id, request, row.at, now(), true);
  }

  /** The office's own checks for one request, the same at pick-up and when a held request is looked at again. */
  #decide(request: ReleaseRequest, askedAt: number): AskOutcome {
    const { book, now } = this.#deps;
    return decideAsk({
      request,
      askedAt,
      now: now(),
      connected: this.#deps.connected,
      thread: this.#deps.thread,
      notNow: (repo, version) => book.notNowSince(repo, version, now() - RELEASE_REQUEST_LIMITS.notNowMs),
      openCard: this.#deps.openCard,
      ...(this.#deps.openCardVersion === undefined ? {} : { openCardVersion: this.#deps.openCardVersion }),
      ...(this.#deps.settled === undefined ? {} : { settled: this.#deps.settled }),
    });
  }

  /**
   * The office reads requests and the threads' own notes on separate rounds, so a request can be read a moment
   * before the notes of the thread that sent it. Held requests are therefore checked again, with exactly the same
   * checks: one whose thread is now known (right project, right role) opens its card as recognised. A thread the
   * office still has not heard from, or one that is another role or project, stays held. Returns how many opened.
   */
  async recheckHeld(): Promise<number> {
    const { book } = this.#deps;
    let opened = 0;
    for (const held of book.held()) {
      if (this.#decide(held.request, held.at).kind !== "open") continue;
      book.removeHeld(held.id);
      await this.#openCard(held.id, held.request, held.at, held.pickedUpAt, true);
      opened += 1;
    }
    return opened;
  }

  async #openCard(
    id: string,
    request: ReleaseRequest,
    at: number,
    pickedUpAt: number,
    recognised: boolean,
  ): Promise<void> {
    const { book } = this.#deps;
    try {
      const entry = await this.#deps.open({
        repo: request.repo,
        ...(request.version === undefined ? {} : { version: request.version }),
        askedBy: askedByOf(
          request,
          at,
          pickedUpAt,
          recognised,
          this.#deps.thread(request.sessionId)?.threadId,
        ),
      });
      const { status, ...extra } = statusOf(entry);
      book.markSeen({ id, outcome: status, entryId: entry.id, request, at, pickedUpAt, recognised });
      await this.#tell(id, status, extra);
    } catch {
      book.markSeen({ id, outcome: "stopped", request, at, pickedUpAt, recognised });
      await this.#tell(id, "stopped", { reason: "the office could not check the project" });
    }
  }

  async #reopen(seen: SeenAsk): Promise<void> {
    const { request } = seen;
    try {
      const entry = await this.#deps.open({
        repo: request.repo,
        ...(request.version === undefined ? {} : { version: request.version }),
        askedBy: askedByOf(
          request,
          seen.at,
          seen.pickedUpAt ?? seen.at,
          seen.recognised !== false,
          this.#deps.thread(request.sessionId)?.threadId,
        ),
      });
      this.#deps.book.setOutcome(seen.id, statusOf(entry).status, entry.id);
    } catch {
      // The card stays unopened; the owner can ask again, and nothing was published.
    }
  }

  async #tell(
    id: string,
    status: ReleaseRequestStatus,
    extra: { reason?: string; link?: string; missing?: MissingPiece },
  ): Promise<void> {
    try {
      await this.#deps.answer(id, status, extra);
    } catch {
      if (!this.#told) {
        this.#told = true;
        this.#deps.say?.("A release request was handled here but the relay could not be told.");
      }
    }
  }
}

/** The asker block of a card: only what the request said and what this office knows, never a judgement. */
function askedByOf(
  request: ReleaseRequest,
  at: number,
  pickedUpAt: number,
  recognised: boolean,
  threadId?: string,
): AskedBy {
  // A thread the office does not recognise gets no link: it does not know that thread.
  const link = recognised && threadId !== undefined ? threadUrl(threadId) : undefined;
  return {
    thread: request.sessionId,
    role: request.role,
    at,
    pickedUpAt,
    recognised,
    ...(request.version === undefined ? {} : { version: request.version }),
    ...(link === undefined ? {} : { threadLink: link }),
    ...(request.line === undefined ? {} : { line: request.line }),
  };
}

/** What is kept for a request whose shape was refused: nothing the asker sent. */
const fallbackRequest: ReleaseRequest = { repo: "none/none", sessionId: "none", role: "generalist" };
