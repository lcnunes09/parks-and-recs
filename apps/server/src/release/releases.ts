import { isSettled, latestPublished } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { ReleaseList } from "./added-projects.ts";
import type { ConnectFlow } from "./connect-flow.ts";
import type { MissingPiece, PieceState } from "./connection-pieces.ts";
import { REPO_NAME } from "./github-port.ts";
import type { InstallView, InstallWatch } from "./install-watch.ts";
import type { HistoryEntry, HistoryRow, PublishedRelease, ReleaseHistory } from "./history.ts";
import type { ReleaseAsks, HeldView } from "./release-asks.ts";
import { tidyCards, type TidyInput } from "./release-card-tidy.ts";
import type { AskedBy, ReleaseDesk, ReleaseEntry, SettledInfo } from "./release-desk.ts";

const INSTALLED_APPS_PAGE = "https://github.com/settings/installations";

/** One project's latest published release, with the install line for this computer (release-board-cleanup). */
export interface LatestRelease {
  readonly version: string;
  /** When it was published, in milliseconds since the epoch. */
  readonly at: number;
  readonly link?: string;
  /** The install status of this very release on this computer. Left out until the office has looked. */
  readonly install?: InstallView;
}

export interface ReleasesView {
  readonly open: readonly ReleaseEntry[];
  readonly held: readonly ReleaseEntry[];
  readonly done: readonly ReleaseEntry[];
  readonly history: readonly HistoryRow[];
  /** The projects on Rosa's list. */
  readonly projects: readonly string[];
  /** Requests through the relay that were not recognised and wait for the owner (release-requests). */
  readonly asked: readonly HeldView[];
  /** How many held requests were dropped because the list is full. */
  readonly askedDropped: number;
  /** How many requests were refused today. Counted, never listed. */
  readonly refusedToday: number;
  /** The latest published release of each project that has one. A project with none has no entry. */
  readonly latest: Readonly<Record<string, LatestRelease>>;
  /** The install status of each project's latest release (release-install-status): the table's cell. */
  readonly installs: Readonly<Record<string, InstallView>>;
  /** Projects waiting to be connected, and ones that finished lately (rosa-connect-new-repos). */
  readonly connecting: readonly ConnectCardView[];
  /** This computer's own name, for "Installed on {name}". Left out when none is set. */
  readonly computerName?: string;
}

/** What Releases needs from the release requests: the held list, the two window presses, and card changes. */
export type AskDesk = Pick<
  ReleaseAsks,
  "held" | "heldDropped" | "refusedToday" | "expireHeld" | "openAnyway" | "dismiss" | "entryChanged"
> &
  Partial<
    Pick<
      ReleaseAsks,
      "closeSettled" | "recheckHeld" | "entryClosed" | "connecting" | "connected" | "notNowConnect"
    >
  >;

/**
 * One connect card as a window draws it (rosa-connect-new-repos): the three pieces by name and state, the first one
 * missing as a code, and the address of the one button. Names, codes and numbers only: nothing a thread wrote.
 */
export interface ConnectCardView {
  readonly repo: string;
  /** "waiting": pieces still missing. "connected": all done lately; shows what the office did. */
  readonly kind: "waiting" | "connected";
  readonly checkedAt: number;
  readonly asks?: number;
  readonly since?: number;
  readonly installed?: PieceState;
  readonly list?: PieceState;
  readonly rule?: PieceState;
  readonly missing?: MissingPiece;
  readonly installUrl?: string;
  readonly addedToList?: boolean;
  readonly madeRule?: boolean;
}

/** What Rosa may ask: a project, and optionally a version and the pull requests that must go in first. */
export interface ReleaseRequestBody {
  readonly repo: string;
  readonly version?: string;
  readonly mustGoFirst?: readonly number[];
}

/** What the owner presses in an office window. Only a window can send these (never an HTTP route). */
export type ReleasePress =
  | {
      readonly action:
        | "release"
        | "not-now"
        | "check-again"
        | "check-install"
        | "open-anyway"
        | "dismiss"
        | "close-settled"
        | "connect-not-now";
      readonly id: string;
    }
  | { readonly action: "edit"; readonly id: string; readonly version?: string; readonly notes?: string };

const MAX_NOTES = 20_000;
/** How long a settled card waits for a window to close it before the office does. */
const SETTLED_GRACE_MS = 60_000;

/** Reads Rosa's request. Anything that is not exactly this shape is refused. */
export function parseReleaseRequest(body: unknown): ReleaseRequestBody | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const { repo, version, mustGoFirst, ...rest } = body as Record<string, unknown>;
  if (Object.keys(rest).length > 0 || typeof repo !== "string" || !REPO_NAME.test(repo)) return undefined;
  if (version !== undefined && (typeof version !== "string" || version.length > 40)) return undefined;
  if (
    mustGoFirst !== undefined &&
    (!Array.isArray(mustGoFirst) ||
      mustGoFirst.length > 50 ||
      !mustGoFirst.every((n) => Number.isInteger(n) && (n as number) > 0))
  )
    return undefined;
  return {
    repo,
    ...(version === undefined ? {} : { version }),
    ...(mustGoFirst === undefined ? {} : { mustGoFirst: mustGoFirst as number[] }),
  };
}

/** Reads a press from a window's message, or nothing. */
export function parseReleasePress(message: Record<string, unknown>): ReleasePress | undefined {
  const { type, id, action, version, notes } = message;
  if (type !== "release" || typeof id !== "string" || id.length === 0 || id.length > 64) return undefined;
  if (
    action === "release" ||
    action === "not-now" ||
    action === "check-again" ||
    action === "check-install" ||
    action === "open-anyway" ||
    action === "dismiss" ||
    action === "close-settled"
  )
    return { action, id };
  // The id of a connect card is its project's own name, so only a plain owner/name is read.
  if (action === "connect-not-now") return REPO_NAME.test(id) ? { action, id } : undefined;
  if (action !== "edit") return undefined;
  if (version !== undefined && (typeof version !== "string" || version.length > 40)) return undefined;
  if (notes !== undefined && (typeof notes !== "string" || notes.length > MAX_NOTES)) return undefined;
  return {
    action,
    id,
    ...(version === undefined ? {} : { version }),
    ...(notes === undefined ? {} : { notes }),
  };
}

/** The releases as the office shows them: the desk, the history, and a note to every window when something changes. */
export class Releases {
  readonly #desk: ReleaseDesk;
  readonly #history: ReleaseHistory;
  readonly #bus: EventBus<OfficeMessage>;
  readonly #projects: ReleaseList;
  readonly #connect: ConnectFlow | undefined;
  readonly #installs: InstallWatch | undefined;
  readonly #now: () => number;
  readonly #computerName: string | undefined;
  #asks: AskDesk | undefined;
  /** When each settled card was first seen settled, for the backstop that closes one nobody opened. */
  readonly #settledSince = new Map<string, number>();
  /** What windows were last told about the held list and the refused count. */
  #askSignature = "";

  constructor(deps: {
    desk: ReleaseDesk;
    history: ReleaseHistory;
    bus: EventBus<OfficeMessage>;
    projects: ReleaseList | readonly string[];
    /** Adds a project that asked for a release and installed the App to the list, and finishes its setup. */
    connect?: ConnectFlow;
    /** Keeps the quiet "ready to install" status (release-install-status). Without it nothing is looked at. */
    installs?: InstallWatch;
    now?: () => number;
    computerName?: string;
  }) {
    this.#computerName = deps.computerName;
    this.#installs = deps.installs;
    this.#now = deps.now ?? Date.now;
    this.#projects = Array.isArray(deps.projects)
      ? {
          all: () => deps.projects as readonly string[],
          includes: (repo) => (deps.projects as readonly string[]).includes(repo),
        }
      : (deps.projects as ReleaseList);
    this.#connect = deps.connect;
    this.#desk = deps.desk;
    this.#history = deps.history;
    this.#bus = deps.bus;
  }

  /** Connects the requests that come through the relay (release-requests); without them nothing changes. */
  attachAsks(asks: AskDesk): void {
    this.#asks = asks;
  }

  /** What the release door published, from its own record (finish-release-row-when-published). */
  published(): PublishedRelease[] {
    return this.#history.published();
  }

  /** The requests a thread made that are still on the desk, so a newer one brings a finished row home. */
  asks(): { thread: string; at: number }[] {
    return this.#desk.asks();
  }

  /** Whether a project is on Rosa's list right now (the settings line plus the projects the office added). */
  listed(repo: string): boolean {
    return this.#projects.includes(repo);
  }

  /** The steps the office does by itself for a project that asked for a release (rosa-connect-new-repos). */
  connectFlow(): ConnectFlow | undefined {
    return this.#connect;
  }

  /** The id of the card open for a project, if any. */
  openCardFor(repo: string): string | undefined {
    return this.#desk.openCardFor(repo);
  }

  /** The version on the card open for a project, if any. */
  openVersionFor(repo: string): string | undefined {
    return this.#desk.openVersionFor(repo);
  }

  /** A resend for a card already open: its checks are read again and the windows hear of it. */
  async refreshOpen(id: string): Promise<ReleaseEntry | undefined> {
    const entry = await this.#desk.refreshOpen(id);
    this.#bus.publish({ kind: "releases_changed" });
    return entry;
  }

  /**
   * Moves cards that no longer belong on the desk to History, each with its one reason (clean-up-stale-release-cards).
   * It changes only the office's own cards and History: it has no way to reach GitHub, and it is no approval. A record
   * that cannot be read closes nothing, except that a newer card still replaces the older ones.
   */
  async tidy(moment: Pick<TidyInput, "opened" | "justPublished"> = {}): Promise<number> {
    const record = this.#record();
    if (record === undefined && moment.opened === undefined) return 0;
    const published = record ?? [];
    const closings = tidyCards({ cards: this.#desk.cards(), published, now: this.#now(), ...moment });
    for (const closing of closings) {
      const entry = this.#desk.close(closing.id);
      if (entry === undefined) continue;
      this.#history.add({
        action: "publish",
        repo: entry.repo,
        version: entry.version,
        result: closing.reason,
        ...(closing.byVersion === undefined ? {} : { byVersion: closing.byVersion }),
        ...(entry.reason === undefined ? {} : { reason: entry.reason }),
      });
      const link = published.find(
        (row) => row.repo === entry.repo && row.version === closing.byVersion,
      )?.link;
      await this.#asks?.entryClosed?.(entry, closing.reason, link);
    }
    if (closings.length > 0) this.#bus.publish({ kind: "releases_changed" });
    return closings.length;
  }

  /** Whether a card is still on the desk (a restart empties it). */
  has(id: string): boolean {
    const { open, held, done } = this.#desk.view();
    return [...open, ...held, ...done].some((entry) => entry.id === id);
  }

  /**
   * One pass of the install watch: takes up the newest release each project published in the last 30 minutes
   * (from the history, so a restart or any publish path is covered), then looks at whatever is due. Read only.
   */
  async installTick(): Promise<void> {
    const installs = this.#installs;
    if (installs === undefined) return;
    const newest = new Map<string, { repo: string; version: string; at: number }>();
    for (const release of this.#history.published()) newest.set(release.repo, release);
    for (const release of newest.values()) {
      if (this.#now() - release.at >= 30 * 60_000) continue;
      if (installs.view(release.repo)?.tag === release.version) continue;
      installs.published({ repo: release.repo, tag: release.version, at: release.at });
    }
    await installs.tick();
  }

  /** What the record shows was published, or nothing when it cannot be read (then nothing is settled or closed). */
  #record(): PublishedRelease[] | undefined {
    try {
      return this.#history.published();
    } catch {
      return undefined;
    }
  }

  /** Whether a version is already out in a project, by the record alone. */
  isSettled(repo: string, version: string): boolean {
    const record = this.#record();
    return record !== undefined && isSettled(record, repo, version);
  }

  /** When a settled version went out: its own line in the record, else the project's latest. */
  #settledInfo(record: readonly PublishedRelease[], repo: string, version: string): SettledInfo | undefined {
    if (!isSettled(record, repo, version)) return undefined;
    const own = [...record].reverse().find((row) => row.repo === repo && row.version === version);
    const latestTag = latestPublished(record, repo);
    const row = own ?? [...record].reverse().find((one) => one.repo === repo && one.version === latestTag);
    return row === undefined
      ? undefined
      : { at: row.at, ...(row.link === undefined ? {} : { link: row.link }) };
  }

  view(): ReleasesView {
    const installs = this.#installs;
    const record = this.#record();
    const byRepo = Object.fromEntries(
      (installs?.repos() ?? []).flatMap((repo) => {
        const view = installs?.view(repo);
        return view === undefined ? [] : [[repo, view] as const];
      }),
    );
    const desk = this.#desk.view();
    const latest = new Map<string, LatestRelease>();
    for (const repo of record === undefined ? [] : new Set(record.map((row) => row.repo))) {
      const tag = latestPublished(record ?? [], repo);
      const row = [...(record ?? [])].reverse().find((one) => one.repo === repo && one.version === tag);
      if (row === undefined) continue;
      const install = new Map(Object.entries(byRepo)).get(repo);
      latest.set(repo, {
        version: row.version,
        at: row.at,
        ...(row.link === undefined ? {} : { link: row.link }),
        ...(install?.tag === row.version ? { install } : {}),
      });
    }
    const outThere = (repo: string, version: string): boolean =>
      record !== undefined && isSettled(record, repo, version);
    return {
      ...desk,
      // A card whose version is already out shows that, and a held version that is out leaves the list.
      open: desk.open.map((entry) => {
        const settled =
          record === undefined ? undefined : this.#settledInfo(record, entry.repo, entry.version);
        return settled === undefined ? entry : { ...entry, settled };
      }),
      held: desk.held.filter((entry) => !outThere(entry.repo, entry.version)),
      latest: Object.fromEntries(latest),
      // The card of a release shows the status of that same release, and only while it is the project's latest.
      done: desk.done.map((entry) => {
        const install = byRepo[entry.repo];
        return install?.tag === entry.version ? { ...entry, install } : entry;
      }),
      installs: byRepo,
      connecting: this.#connectCards(),
      ...(this.#computerName === undefined ? {} : { computerName: this.#computerName }),
      history: this.#history.list(50),
      projects: this.#projects.all(),
      asked: (this.#asks?.held() ?? []).filter(
        (row) => row.version === undefined || !outThere(row.repo, row.version),
      ),
      askedDropped: this.#asks?.heldDropped() ?? 0,
      refusedToday: this.#asks?.refusedToday() ?? 0,
    };
  }

  /** The connect cards: projects waiting for their connection, then the ones that finished lately. */
  #connectCards(): ConnectCardView[] {
    const waiting = (this.#asks?.connecting?.() ?? []).map((one): ConnectCardView => {
      const { pieces } = one.state;
      return {
        repo: one.repo,
        kind: "waiting",
        asks: one.asks,
        since: one.since,
        checkedAt: one.state.checkedAt,
        installed: pieces.installed,
        list: pieces.list,
        rule: pieces.rule,
        ...(pieces.missing === undefined ? {} : { missing: pieces.missing }),
        ...(pieces.missing === "not-installed" || pieces.missing === "not-connected"
          ? { installUrl: this.#connect?.knownInstallUrl() ?? INSTALLED_APPS_PAGE }
          : {}),
      };
    });
    const waitingRepos = new Set(waiting.map((one) => one.repo));
    const connected = (this.#asks?.connected?.() ?? [])
      .filter((one) => !waitingRepos.has(one.repo))
      .map((one): ConnectCardView => ({
        repo: one.repo,
        kind: "connected",
        checkedAt: one.at,
        addedToList: one.addedToList,
        madeRule: one.madeRule,
      }));
    return [...waiting, ...connected];
  }

  /** Takes a settled card off the desk, once. A card that is not settled stays. */
  async #closeSettledCard(id: string): Promise<void> {
    const entry = this.view().open.find((one) => one.id === id);
    if (entry?.settled === undefined) return;
    this.#desk.close(id);
    this.#bus.publish({ kind: "releases_changed" });
    await this.#asks?.entryChanged(entry);
  }

  /** Tells every window when the held list or the refused count differs from what it was last told. */
  askListsChanged(): void {
    const { asked, askedDropped, refusedToday, connecting } = this.view();
    const signature = JSON.stringify([
      asked.map((row) => row.id),
      askedDropped,
      refusedToday,
      // A connect card changes when a piece is ticked, not only when its first missing piece does.
      connecting.map((card) => [card.repo, card.kind, card.installed, card.list, card.rule, card.missing]),
      this.#history.list(1)[0],
    ]);
    if (signature === this.#askSignature) return;
    this.#askSignature = signature;
    this.#bus.publish({ kind: "releases_changed" });
  }

  /** Writes a quiet line into the board's history (an expired or dismissed request). */
  writeHistory(entry: HistoryEntry): void {
    this.#history.add(entry);
  }

  /**
   * A settled card closes by itself when a window has it open. This is the backstop for a card nobody opened: after
   * a minute the office takes it off the desk, so it cannot linger and its asker hears "already published".
   */
  async #closeStaleSettledCards(): Promise<void> {
    const settled = this.view().open.filter((entry) => entry.settled !== undefined);
    const stillThere = new Set(settled.map((entry) => entry.id));
    for (const id of [...this.#settledSince.keys()]) if (!stillThere.has(id)) this.#settledSince.delete(id);
    for (const entry of settled) {
      const since = this.#settledSince.get(entry.id) ?? this.#now();
      this.#settledSince.set(entry.id, since);
      if (this.#now() - since >= SETTLED_GRACE_MS) await this.#closeSettledCard(entry.id);
    }
  }

  /** Held requests more than a day old leave the list. Returns how many left. */
  async expireHeldAsks(): Promise<number> {
    const left = (await this.#asks?.expireHeld()) ?? 0;
    // A request read before its thread's notes arrived opens now that the thread is known.
    if (((await this.#asks?.recheckHeld?.()) ?? 0) > 0) this.#bus.publish({ kind: "releases_changed" });
    await this.#asks?.closeSettled?.();
    await this.tidy();
    await this.#closeStaleSettledCards();
    this.askListsChanged();
    return left;
  }

  async request(body: ReleaseRequestBody & { readonly askedBy?: AskedBy }): Promise<ReleaseEntry> {
    const entry = await this.#desk.request(body);
    // A new card replaces the older live cards of its project before any window sees two.
    await this.tidy({ opened: entry.id });
    this.#bus.publish({ kind: "releases_changed" });
    return entry;
  }

  async press(press: ReleasePress): Promise<void> {
    if (press.action === "check-install") {
      // The id is a done card's, or the project's own name from the Releases table. Anything else is ignored.
      const card = this.#desk.view().done.find((entry) => entry.id === press.id);
      const repo = card?.repo ?? (REPO_NAME.test(press.id) ? press.id : undefined);
      if (repo !== undefined) await this.#installs?.checkAgain(repo);
      return;
    }
    if (press.action === "open-anyway" || press.action === "dismiss") {
      // Opening a card is not an approval: the card still waits for the owner's own press of Release.
      if (press.action === "open-anyway") await this.#asks?.openAnyway(press.id);
      else await this.#asks?.dismiss(press.id);
      this.#bus.publish({ kind: "releases_changed" });
      return;
    }
    if (press.action === "connect-not-now") {
      await this.#asks?.notNowConnect?.(press.id);
      this.#bus.publish({ kind: "releases_changed" });
      return;
    }
    if (press.action === "close-settled") {
      await this.#closeSettledCard(press.id);
      return;
    }
    // A version that is already out is never released again; the door would refuse it, and the card says so.
    const current = this.view().open.find((one) => one.id === press.id);
    if (current?.settled !== undefined) return;
    let entry: ReleaseEntry | undefined;
    if (press.action === "edit") {
      entry = await this.#desk.edit(press.id, {
        ...(press.version === undefined ? {} : { version: press.version }),
        ...(press.notes === undefined ? {} : { notes: press.notes }),
      });
    } else if (press.action === "release") entry = await this.#desk.release(press.id);
    else if (press.action === "check-again") entry = await this.#desk.checkAgain(press.id);
    else entry = this.#desk.notNow(press.id);
    // A card that published closes the older cards of its project that did not.
    if (entry?.state === "done" && press.action === "release")
      await this.tidy({ justPublished: { repo: entry.repo, version: entry.version, byCard: entry.id } });
    this.#bus.publish({ kind: "releases_changed" });
    // The request's own card changed, so its asker hears of it. A card the office opened itself is not told.
    if (entry !== undefined) await this.#asks?.entryChanged(entry);
  }
}
