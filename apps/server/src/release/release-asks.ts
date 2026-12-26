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
import type { ConnectFlow, ConnectState } from "./connect-flow.ts";
import type { MissingPiece } from "./connection-pieces.ts";
import {
  type AskOutcome,
  decideAsk,
  recognisedAsker,
  type HeldReason,
  type KnownThread,
} from "./ask-checks.ts";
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
  /** Reads and finishes a project's connection (rosa-connect-new-repos). Left out, a refusal is final as before. */
  readonly connect?: Pick<ConnectFlow, "step" | "refreshIfDue" | "forget" | "installUrl">;
  readonly say?: (text: string) => void;
  /** Writes a quiet line into the release board's history (an expired or dismissed request). */
  readonly history?: (entry: HistoryEntry) => void;
}

/** One project that asked for a release and is waiting to be connected: what the connect card shows. */
export interface ConnectingView {
  readonly repo: string;
  /** How many requests wait on it. */
  readonly asks: number;
  /** When the first of them was asked, in milliseconds since the epoch. */
  readonly since: number;
  readonly state: ConnectState;
}

/** A project that finished connecting lately, with what the office did by itself. */
export interface ConnectedView {
  readonly repo: string;
  readonly at: number;
  readonly addedToList: boolean;
  readonly madeRule: boolean;
}

/** The "version" the Not now memory uses for a connect card, so it never mixes with a release version. */
const CONNECT_KEY = "connect";
const NOT_CONNECTING = "the owner chose not to connect this project yet";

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
  /** The last missing piece each waiting request was told about, so the same words are not sent twice. */
  readonly #toldMissing = new Map<string, MissingPiece>();
  /** The last look at each waiting project, for its card. */
  readonly #states = new Map<string, ConnectState>();
  readonly #connected = new Map<string, { at: number; addedToList: boolean; madeRule: boolean }>();
  /** Projects whose "connected" line was already written in this run. */
  readonly #lined = new Set<string>();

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
    await this.#route(row.id, parsed.request, row.at, false);
  }

  /**
   * Reads the connection of the asked project (when this office can), runs the office's checks and carries out the
   * outcome. `late` is a request that waited for the connection: when it finally opens a card, the asker reads
   * "accepted", and when the connection is still not done nothing is repeated unless the missing piece changed.
   */
  async #route(
    id: string,
    request: ReleaseRequest,
    at: number,
    late: boolean,
    known?: ConnectState,
  ): Promise<void> {
    const { book, now } = this.#deps;
    const asking = now() - at <= RELEASE_REQUEST_LIMITS.lapseMs;
    const state =
      known ??
      (this.#deps.connect !== undefined && asking && this.#recognised(request)
        ? await this.#deps.connect.step(request.repo)
        : undefined);
    if (state !== undefined) this.#states.set(request.repo, state);
    const outcome = this.#decide(request, at, state);
    if (outcome.kind === "already-published") {
      book.markSeen({ id, outcome: "already-published", request, at });
      book.addRefused(now());
      return this.#tell(id, "already-published", {});
    }
    if (outcome.kind === "expired") {
      book.markSeen({ id, outcome: "expired", request, at });
      this.#deps.history?.({
        action: "request",
        repo: request.repo,
        ...(request.version === undefined ? {} : { version: request.version }),
        result: "expired",
        askedAt: at,
      });
      return this.#tell(id, "expired", {});
    }
    if (outcome.kind === "refused" && outcome.missing !== undefined && state !== undefined) {
      return this.#waitForConnection(id, request, at, outcome.missing, outcome.reason);
    }
    if (outcome.kind === "refused" || outcome.kind === "not-now") {
      book.markSeen({ id, outcome: outcome.kind, request, at });
      if (outcome.kind === "refused") book.addRefused(now());
      return this.#tell(id, outcome.kind, {
        reason: outcome.reason,
        ...(outcome.kind === "refused" && outcome.missing !== undefined ? { missing: outcome.missing } : {}),
      });
    }
    if (outcome.kind === "held") {
      book.markSeen({ id, outcome: "held", request, at });
      const dropped = book.addHeld({
        id,
        request,
        at,
        reason: outcome.reason,
        pickedUpAt: now(),
      });
      this.#deps.say?.("A release request from a thread I do not recognise is waiting in the held list.");
      // The asker reads only "held": a wrong guess teaches nothing. Requests the full list pushed out are told so.
      for (const id of dropped) {
        book.setOutcome(id, "dismissed");
        await this.#tell(id, "dismissed", {});
      }
      return this.#tell(id, "held", {});
    }
    if (outcome.kind === "already-open") {
      // A resend reuses the card: its checks are read again and every request on it hears the result.
      const refreshed = await this.#refresh(outcome.entryId);
      const { status, ...extra } =
        refreshed === undefined ? { status: "card-open" as const } : statusOf(refreshed);
      book.markSeen({ id, outcome: status, entryId: outcome.entryId, request, at });
      if (refreshed !== undefined) await this.entryChanged(refreshed);
      return this.#tell(id, status, extra);
    }
    await this.#openCard(id, request, at, now(), true, late ? "accepted" : undefined);
    if (state !== undefined && (late || state.done.addedToList || state.done.madeRule))
      this.#connectedLine(request.repo, state);
  }

  /** Only a request from a thread the office knows (right project, right role) may set the connect step going. */
  #recognised(request: ReleaseRequest): boolean {
    const { now, thread } = this.#deps;
    return recognisedAsker({ request, thread, now: now() });
  }

  /**
   * A request for a project that is not connected yet is not final: it waits (outcome "connecting"), the asker reads
   * what is missing, and the timed re-check sends it on when the pieces are in place. The asker is told again only
   * when the missing piece changes.
   */
  async #waitForConnection(
    id: string,
    request: ReleaseRequest,
    at: number,
    missing: MissingPiece,
    reason: string,
  ): Promise<void> {
    const { book, now } = this.#deps;
    if (book.notNowSince(request.repo, CONNECT_KEY, now() - RELEASE_REQUEST_LIMITS.notNowMs)) {
      book.markSeen({ id, outcome: "not-now", request, at });
      return this.#tell(id, "not-now", { reason: NOT_CONNECTING });
    }
    book.markSeen({ id, outcome: "connecting", request, at });
    // Read the App's page now, so the card's button opens the right place when the window draws it.
    if (missing === "not-installed" || missing === "not-connected") await this.#deps.connect?.installUrl();
    if (this.#toldMissing.get(id) === missing) return;
    this.#toldMissing.set(id, missing);
    await this.#tell(id, "refused", { reason, missing });
  }

  /** The projects waiting to be connected, for their connect cards. A project the owner said Not now to is left out. */
  connecting(): ConnectingView[] {
    const { book, connect } = this.#deps;
    if (connect === undefined) return [];
    const byRepo = new Map<string, SeenAsk[]>();
    for (const seen of book.connecting())
      byRepo.set(seen.request.repo, [...(byRepo.get(seen.request.repo) ?? []), seen]);
    const views: ConnectingView[] = [];
    for (const [repo, rows] of byRepo) {
      if (this.connectHidden(repo)) continue;
      const state = this.#states.get(repo);
      if (state === undefined) continue;
      views.push({ repo, asks: rows.length, since: rows[0]?.at ?? 0, state });
    }
    return views;
  }

  /** Whether the owner said Not now to this project's connect card in the last day. */
  connectHidden(repo: string): boolean {
    const { book, now } = this.#deps;
    return book.notNowSince(repo, CONNECT_KEY, now() - RELEASE_REQUEST_LIMITS.notNowMs);
  }

  /** The owner pressed Not now on a connect card: it stays away for a day and every asker is told. */
  async notNowConnect(repo: string): Promise<void> {
    const { book, now } = this.#deps;
    book.rememberNotNow(repo, CONNECT_KEY, now());
    for (const seen of book.connecting().filter((one) => one.request.repo === repo)) {
      book.setOutcome(seen.id, "not-now");
      await this.#tell(seen.id, "not-now", { reason: NOT_CONNECTING });
    }
  }

  /**
   * The timed re-check: reads each waiting project (at most once a minute) and sends on the requests whose project
   * is now connected, with the same checks as a new request. Returns how many requests it moved on.
   */
  async recheckConnecting(): Promise<number> {
    const { book, connect } = this.#deps;
    if (connect === undefined) return 0;
    let moved = 0;
    const repos = [...new Set(book.connecting().map((seen) => seen.request.repo))];
    for (const repo of repos) {
      const state = await connect.refreshIfDue(repo);
      this.#states.set(repo, state);
      for (const seen of book.connecting().filter((one) => one.request.repo === repo)) {
        await this.#route(seen.id, seen.request, seen.at, true, state);
        if (book.seen(seen.id)?.outcome !== "connecting") moved += 1;
      }
      if (!book.connecting().some((one) => one.request.repo === repo)) connect.forget(repo);
    }
    return moved;
  }

  /** Projects that finished connecting in the last day, newest first, for the connected card. */
  connected(): ConnectedView[] {
    const cutoff = this.#deps.now() - RELEASE_REQUEST_LIMITS.lapseMs;
    return [...this.#connected.entries()]
      .filter(([, one]) => one.at >= cutoff)
      .map(([repo, one]) => ({ repo, ...one }))
      .sort((a, b) => b.at - a.at);
  }

  /** One quiet History line: the project finished connecting. */
  #connectedLine(repo: string, state?: ConnectState): void {
    this.#connected.set(repo, {
      at: this.#deps.now(),
      addedToList: state?.done.addedToList ?? false,
      madeRule: state?.done.madeRule ?? false,
    });
    if (this.#lined.has(repo)) return;
    this.#lined.add(repo);
    this.#deps.history?.({
      action: "request",
      repo,
      result: "ok",
      reason: "connected: Rosa's App installed, on the release list, main-line rule in place",
    });
  }

  /** The office's own checks for one request, the same at pick-up and when a held request is looked at again. */
  #decide(request: ReleaseRequest, askedAt: number, state?: ConnectState): AskOutcome {
    const { book, now } = this.#deps;
    return decideAsk({
      request,
      askedAt,
      now: now(),
      connected: this.#deps.connected,
      ...(state === undefined ? {} : { missingPiece: () => state.pieces.missing }),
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
    told?: ReleaseRequestStatus,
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
      // A request that waited for the connection reads "accepted" once; what happens to its card follows as usual.
      await this.#tell(id, told ?? status, told === undefined ? extra : {});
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
