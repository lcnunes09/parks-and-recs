import type { ApprovalLedger } from "./approval.ts";
import { failures, proposeVersion, type CheckResult } from "./checks.ts";
import type { InstallView } from "./install-watch.ts";
import { buildNotes, kindOf, type Polish } from "./notes.ts";
import type { TidyCard } from "./release-card-tidy.ts";
import type { ReleaseDoor } from "./release-door.ts";

export type EntryState = "ready" | "stopped" | "held" | "done";

/** One release the owner can see: a card in Needs you while open, a note on Rosa's board while held. */
export interface ReleaseEntry {
  readonly id: string;
  readonly repo: string;
  readonly version: string;
  readonly sha: string;
  readonly notes: string;
  readonly state: EntryState;
  readonly checks: readonly CheckResult[];
  readonly reason?: string;
  readonly link?: string;
  readonly releaseWorkflows: readonly string[];
  readonly immutableReleases: boolean;
  /** When the checks were last read from GitHub (epoch ms), so a stopped card can say how old they are. */
  readonly readAt?: number;
  /**
   * When the owner or the office last changed this card (epoch ms): set on open, Check again, edit, resend and a
   * publish that stopped. A stopped card untouched for three days expires (clean-up-stale-release-cards).
   */
  readonly touchedAt?: number;
  /** The release before this one, so the card can say what the version follows. */
  readonly lastTag?: string;
  /** True when Rosa proposed the version; false when the owner chose or edited it. */
  readonly suggested: boolean;
  /** Who asked for this card through the relay (release-requests). Left out for a card opened on this computer. */
  readonly askedBy?: AskedBy;
  /**
   * Added by the Releases view when this version is already out (release-board-cleanup): when it was published and
   * where to read it. Such a card offers no Release and closes by itself.
   */
  readonly settled?: SettledInfo;
  /** Only on a done card, added by the Releases view: whether the release can be installed yet. Never an ask. */
  readonly install?: InstallView;
}

/** A version that is already out: when it was published, and a link to it when there is one. */
export interface SettledInfo {
  readonly at: number;
  readonly link?: string;
}

/** The asker of a card. `line` is what the thread wrote about itself: unchecked, shown as "said by the thread". */
export interface AskedBy {
  /** The thread's session id, as the office heard it. */
  readonly thread: string;
  /** The role the request claimed. */
  readonly role: string;
  /** When the relay took the request, in milliseconds since the epoch. */
  readonly at: number;
  /** When this office picked it up, so the card can say how long it waited for the computer. */
  readonly pickedUpAt: number;
  /** The address of the thread, only for an asker the office recognised. */
  readonly threadLink?: string;
  /** The version the request asked for; left out when it asked for any version. */
  readonly version?: string;
  /** False when the office did not recognise the asker and the owner opened the card anyway. */
  readonly recognised: boolean;
  readonly line?: string;
}

export interface ReleaseDeskDeps {
  readonly door: ReleaseDoor;
  readonly ledger: ApprovalLedger;
  readonly newId: () => string;
  /** The clock. Left out, the real one. */
  readonly now?: () => number;
  readonly polish?: Polish;
}

export interface ReleaseRequest {
  readonly repo: string;
  readonly version?: string;
  /** Pull requests the owner said must go in first. */
  readonly mustGoFirst?: readonly number[];
  readonly askedBy?: AskedBy;
}

/**
 * The releases waiting for the owner. In memory: a restart forgets them and Rosa asks again (fail closed). Every
 * answer here re-runs the checks, and only the owner's press (`release`) writes an approval.
 */
export class ReleaseDesk {
  readonly #deps: ReleaseDeskDeps;
  readonly #entries = new Map<string, ReleaseEntry>();
  readonly #mustGoFirst = new Map<string, readonly number[]>();
  readonly #askedBy = new Map<string, AskedBy>();
  /** Notes the owner wrote themselves: kept when the checks run again. */
  readonly #ownNotes = new Set<string>();
  /** Presses of Release still waiting for GitHub: a second press (double click, two windows) joins the first. */
  readonly #pressing = new Map<string, Promise<ReleaseEntry | undefined>>();

  constructor(deps: ReleaseDeskDeps) {
    this.#deps = deps;
  }

  async request(request: ReleaseRequest): Promise<ReleaseEntry> {
    const id = this.#deps.newId();
    this.#mustGoFirst.set(id, request.mustGoFirst ?? []);
    if (request.askedBy !== undefined) this.#askedBy.set(id, request.askedBy);
    return this.#refresh(id, request.repo, { version: request.version });
  }

  async edit(id: string, change: { version?: string; notes?: string }): Promise<ReleaseEntry | undefined> {
    const entry = this.#entries.get(id);
    if (entry === undefined) return undefined;
    if (change.notes !== undefined) this.#ownNotes.add(id);
    return this.#refresh(id, entry.repo, {
      version: change.version ?? entry.version,
      notes: change.notes ?? entry.notes,
      keepNotes: true,
    });
  }

  async checkAgain(id: string): Promise<ReleaseEntry | undefined> {
    const entry = this.#entries.get(id);
    if (entry === undefined) return undefined;
    const keep = this.#ownNotes.has(id);
    return this.#refresh(id, entry.repo, { version: entry.version, notes: entry.notes, keepNotes: keep });
  }

  /** The owner's press of Release. Only a ready card can be released. */
  release(id: string): Promise<ReleaseEntry | undefined> {
    const running = this.#pressing.get(id);
    if (running !== undefined) return running;
    const press = this.#publish(id).finally(() => this.#pressing.delete(id));
    this.#pressing.set(id, press);
    return press;
  }

  async #publish(id: string): Promise<ReleaseEntry | undefined> {
    const entry = this.#entries.get(id);
    if (entry === undefined || entry.state !== "ready") return entry;
    const { door, ledger } = this.#deps;
    ledger.approveFromCard({ repo: entry.repo, version: entry.version, sha: entry.sha, notes: entry.notes });
    const result = await door.publish(
      { repo: entry.repo, version: entry.version, sha: entry.sha, notes: entry.notes },
      entry.askedBy === undefined ? undefined : { thread: entry.askedBy.thread },
    );
    const touchedAt = this.#now();
    if (result.status === "published") return this.#put({ ...entry, state: "done", link: result.url });
    if (result.status === "drafted")
      return this.#put({ ...entry, state: "stopped", reason: result.reason, link: result.url, touchedAt });
    return this.#put({ ...entry, state: "stopped", reason: result.reason, touchedAt });
  }

  notNow(id: string): ReleaseEntry | undefined {
    const entry = this.#entries.get(id);
    if (entry === undefined || entry.state === "done") return entry;
    return this.#put({ ...entry, state: "held" });
  }

  view(): { open: ReleaseEntry[]; held: ReleaseEntry[]; done: ReleaseEntry[] } {
    const all = [...this.#entries.values()];
    return {
      open: all.filter((e) => e.state === "ready" || e.state === "stopped"),
      held: all.filter((e) => e.state === "held"),
      done: all.filter((e) => e.state === "done"),
    };
  }

  /** Takes a card off the desk. Safe to call twice: the second call finds nothing. */
  close(id: string): ReleaseEntry | undefined {
    const entry = this.#entries.get(id);
    if (entry === undefined) return undefined;
    this.#entries.delete(id);
    this.#mustGoFirst.delete(id);
    this.#askedBy.delete(id);
    this.#ownNotes.delete(id);
    return entry;
  }

  /** Who asked for each card still on the desk, so a newer ask can bring a finished row home. */
  asks(): { thread: string; at: number }[] {
    return [...this.#entries.values()].flatMap((entry) =>
      entry.askedBy === undefined ? [] : [{ thread: entry.askedBy.thread, at: entry.askedBy.at }],
    );
  }

  /** The facts the clean-up rules need about every card on the desk. */
  cards(): TidyCard[] {
    return [...this.#entries.values()].map((entry) => ({
      id: entry.id,
      repo: entry.repo,
      version: entry.version,
      state: entry.state,
      touchedAt: entry.touchedAt ?? entry.readAt ?? 0,
      publishing: this.#pressing.has(entry.id),
    }));
  }

  /**
   * A resend for a card that is already open: the checks are read again and the card keeps its place. A card that is
   * publishing, or a card the desk does not hold, is left as it is.
   */
  refreshOpen(id: string): Promise<ReleaseEntry | undefined> {
    if (this.#pressing.has(id)) return Promise.resolve(this.#entries.get(id));
    const entry = this.#entries.get(id);
    if (entry === undefined || (entry.state !== "ready" && entry.state !== "stopped"))
      return Promise.resolve(entry);
    return this.checkAgain(id);
  }

  #now(): number {
    return (this.#deps.now ?? Date.now)();
  }

  /** The id of the card open for a project (ready or stopped), if any. */
  openCardFor(repo: string): string | undefined {
    return this.view().open.find((entry) => entry.repo === repo)?.id;
  }

  /** The version on the card open for a project, if any. */
  openVersionFor(repo: string): string | undefined {
    return this.view().open.find((entry) => entry.repo === repo)?.version;
  }

  #put(entry: ReleaseEntry): ReleaseEntry {
    const askedBy = this.#askedBy.get(entry.id);
    const kept = askedBy === undefined ? entry : { ...entry, askedBy };
    this.#entries.set(entry.id, kept);
    return kept;
  }

  async #refresh(
    id: string,
    repo: string,
    ask: { version?: string | undefined; notes?: string; keepNotes?: boolean },
  ): Promise<ReleaseEntry> {
    const { door } = this.#deps;
    const readAt = this.#now();
    let notes = ask.notes ?? "";
    let version = ask.version ?? "";
    const suggested = version === "";
    let lastTag: string | undefined;
    const view = await door.inspect(repo, async (read) => {
      // The proposal and the notes come from the merged work just read, unless the owner already chose them.
      lastTag = read.lastTag;
      if (version === "")
        version = proposeVersion(
          read.lastTag,
          read.mergedPulls.map((p) => kindOf(p.title)),
        );
      if (ask.keepNotes !== true) notes = await buildNotes(read.mergedPulls, this.#deps.polish);
      return { version, notes, mustGoFirst: this.#mustGoFirst.get(id) ?? [] };
    });
    if (view.headSha === undefined) {
      return this.#put({
        id,
        repo,
        version,
        notes,
        sha: "",
        state: "stopped",
        checks: [],
        reason: view.missing,
        releaseWorkflows: [],
        immutableReleases: false,
        suggested,
        touchedAt: readAt,
      });
    }
    const failed = failures(view.checks ?? []);
    const entry: ReleaseEntry = {
      id,
      repo,
      version,
      notes,
      sha: view.headSha,
      readAt,
      touchedAt: readAt,
      releaseWorkflows: view.releaseWorkflows,
      immutableReleases: view.immutableReleases,
      suggested,
      ...(lastTag === undefined ? {} : { lastTag }),
      state: failed.length === 0 ? "ready" : "stopped",
      checks: view.checks ?? [],
      ...(failed.length === 0 ? {} : { reason: failed.map((c) => c.reason).join(" ") }),
    };
    return this.#put(entry);
  }
}
