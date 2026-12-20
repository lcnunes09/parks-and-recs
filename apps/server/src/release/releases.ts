import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { REPO_NAME } from "./github-port.ts";
import type { InstallView, InstallWatch } from "./install-watch.ts";
import type { HistoryEntry, HistoryRow, PublishedRelease, ReleaseHistory } from "./history.ts";
import type { ReleaseAsks, HeldView } from "./release-asks.ts";
import type { AskedBy, ReleaseDesk, ReleaseEntry } from "./release-desk.ts";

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
  /** The install status of each project's latest release (release-install-status): the table's cell. */
  readonly installs: Readonly<Record<string, InstallView>>;
  /** This computer's own name, for "Installed on {name}". Left out when none is set. */
  readonly computerName?: string;
}

/** What Releases needs from the release requests: the held list, the two window presses, and card changes. */
export type AskDesk = Pick<
  ReleaseAsks,
  "held" | "heldDropped" | "refusedToday" | "expireHeld" | "openAnyway" | "dismiss" | "entryChanged"
>;

/** What Rosa may ask: a project, and optionally a version and the pull requests that must go in first. */
export interface ReleaseRequestBody {
  readonly repo: string;
  readonly version?: string;
  readonly mustGoFirst?: readonly number[];
}

/** What the owner presses in an office window. Only a window can send these (never an HTTP route). */
export type ReleasePress =
  | {
      readonly action: "release" | "not-now" | "check-again" | "check-install" | "open-anyway" | "dismiss";
      readonly id: string;
    }
  | { readonly action: "edit"; readonly id: string; readonly version?: string; readonly notes?: string };

const MAX_NOTES = 20_000;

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
    action === "dismiss"
  )
    return { action, id };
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
  readonly #projects: readonly string[];
  readonly #installs: InstallWatch | undefined;
  readonly #now: () => number;
  readonly #computerName: string | undefined;
  #asks: AskDesk | undefined;
  /** What windows were last told about the held list and the refused count. */
  #askSignature = "";

  constructor(deps: {
    desk: ReleaseDesk;
    history: ReleaseHistory;
    bus: EventBus<OfficeMessage>;
    projects: readonly string[];
    /** Keeps the quiet "ready to install" status (release-install-status). Without it nothing is looked at. */
    installs?: InstallWatch;
    now?: () => number;
    computerName?: string;
  }) {
    this.#computerName = deps.computerName;
    this.#installs = deps.installs;
    this.#now = deps.now ?? Date.now;
    this.#projects = deps.projects;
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

  /** The id of the card open for a project, if any. */
  openCardFor(repo: string): string | undefined {
    return this.#desk.openCardFor(repo);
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

  view(): ReleasesView {
    const installs = this.#installs;
    const byRepo = Object.fromEntries(
      (installs?.repos() ?? []).flatMap((repo) => {
        const view = installs?.view(repo);
        return view === undefined ? [] : [[repo, view] as const];
      }),
    );
    const desk = this.#desk.view();
    return {
      ...desk,
      // The card of a release shows the status of that same release, and only while it is the project's latest.
      done: desk.done.map((entry) => {
        const install = byRepo[entry.repo];
        return install?.tag === entry.version ? { ...entry, install } : entry;
      }),
      installs: byRepo,
      ...(this.#computerName === undefined ? {} : { computerName: this.#computerName }),
      history: this.#history.list(50),
      projects: this.#projects,
      asked: this.#asks?.held() ?? [],
      askedDropped: this.#asks?.heldDropped() ?? 0,
      refusedToday: this.#asks?.refusedToday() ?? 0,
    };
  }

  /** Tells every window when the held list or the refused count differs from what it was last told. */
  askListsChanged(): void {
    const { asked, askedDropped, refusedToday } = this.view();
    const signature = JSON.stringify([
      asked.map((row) => row.id),
      askedDropped,
      refusedToday,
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

  /** Held requests more than a day old leave the list. Returns how many left. */
  async expireHeldAsks(): Promise<number> {
    const left = (await this.#asks?.expireHeld()) ?? 0;
    this.askListsChanged();
    return left;
  }

  async request(body: ReleaseRequestBody & { readonly askedBy?: AskedBy }): Promise<ReleaseEntry> {
    const entry = await this.#desk.request(body);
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
    let entry: ReleaseEntry | undefined;
    if (press.action === "edit") {
      entry = await this.#desk.edit(press.id, {
        ...(press.version === undefined ? {} : { version: press.version }),
        ...(press.notes === undefined ? {} : { notes: press.notes }),
      });
    } else if (press.action === "release") entry = await this.#desk.release(press.id);
    else if (press.action === "check-again") entry = await this.#desk.checkAgain(press.id);
    else entry = this.#desk.notNow(press.id);
    this.#bus.publish({ kind: "releases_changed" });
    // The request's own card changed, so its asker hears of it. A card the office opened itself is not told.
    if (entry !== undefined) await this.#asks?.entryChanged(entry);
  }
}
