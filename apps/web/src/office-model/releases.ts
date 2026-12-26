import { parseConnectCards, type ConnectCardView } from "./release-connect.ts";
import { parseInstall, type InstallView } from "./release-install.ts";
import type { AskedBy, HeldReason, HeldRequest } from "./release-requests.ts";

/**
 * What the window knows about Rosa's releases (rosa-releases-any-project). It holds the card's words and checks,
 * never a key or a token: the office sends only what the card shows.
 */
export type ReleaseState = "ready" | "stopped" | "held" | "done";

export interface ReleaseCheck {
  readonly id: string;
  readonly ok: boolean;
  /** Plain words for the line under the check. */
  readonly reason: string;
}

export interface ReleaseEntry {
  readonly id: string;
  /** "owner/name". */
  readonly repo: string;
  readonly version: string;
  readonly sha: string;
  readonly notes: string;
  readonly state: ReleaseState;
  readonly checks: readonly ReleaseCheck[];
  readonly reason?: string;
  readonly link?: string;
  readonly releaseWorkflows: readonly string[];
  readonly immutableReleases: boolean;
  /** When the checks were last read from GitHub (epoch ms). */
  readonly readAt?: number;
  readonly lastTag?: string;
  readonly suggested: boolean;
  /** Who asked for this card through the relay. Left out for a card opened on this computer. */
  readonly askedBy?: AskedBy;
  /** Only on a done card: whether the release can be installed yet. A quiet status, never an ask. */
  readonly install?: InstallView;
  /** Set by the office when this version is already out (release-board-cleanup): no Release, closes by itself. */
  readonly settled?: { readonly at: number; readonly link?: string };
}

/** One project's latest published release, with this computer's install line. */
export interface LatestRelease {
  readonly version: string;
  readonly at: number;
  readonly link?: string;
  readonly install?: InstallView;
}

export interface ReleasesView {
  readonly open: readonly ReleaseEntry[];
  readonly held: readonly ReleaseEntry[];
  readonly done: readonly ReleaseEntry[];
  readonly history: readonly Record<string, unknown>[];
  /** The projects on Rosa's list ("owner/name"), looked at or not. */
  readonly projects: readonly string[];
  /** Requests that came through the relay from an asker the office did not recognise. Never counted as waiting on you. */
  readonly asked: readonly HeldRequest[];
  /** How many held requests were dropped because the list was full. */
  readonly askedDropped: number;
  /** How many requests were refused today. Counted, never listed. */
  readonly refusedToday: number;
  /** The latest release of each project that has one, by "owner/name". */
  readonly latest: Readonly<Record<string, LatestRelease>>;
  /** The install status of each project's latest release, by "owner/name": what the Releases table shows. */
  readonly installs?: Readonly<Record<string, InstallView>>;
  /** Projects waiting to be connected (and ones that finished lately): the connect cards. */
  readonly connecting: readonly ConnectCardView[];
  /** This computer's own name, for "Installed on {name}". */
  readonly computerName?: string;
}

export const NO_RELEASES: ReleasesView = {
  open: [],
  held: [],
  done: [],
  history: [],
  projects: [],
  asked: [],
  askedDropped: 0,
  refusedToday: 0,
  latest: {},
  connecting: [],
};

const MAX_NOTES = 20_000;
const STATES: readonly string[] = ["ready", "stopped", "held", "done"];
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const text = (v: unknown, max: number): string | undefined =>
  typeof v === "string" ? v.slice(0, max) : undefined;

function parseCheck(v: unknown): ReleaseCheck | undefined {
  if (!isObject(v) || typeof v.id !== "string" || typeof v.ok !== "boolean") return undefined;
  return { id: v.id.slice(0, 40), ok: v.ok, reason: text(v.reason, 400) ?? "" };
}

const CODES: readonly unknown[] = ["never-heard", "role-differs", "project-differs"];
const count = (v: unknown): number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? Math.min(v, 1_000_000) : 0;

function parseReason(v: unknown): HeldReason | undefined {
  if (!isObject(v) || !CODES.includes(v.code)) return undefined;
  if (v.code !== "role-differs") return { code: v.code as "never-heard" | "project-differs" };
  const reported = text(v.reported, 40);
  return { code: "role-differs", ...(reported === undefined ? {} : { reported }) };
}

function parseHeld(v: unknown): HeldRequest | undefined {
  if (!isObject(v) || typeof v.id !== "string" || typeof v.repo !== "string") return undefined;
  if (typeof v.thread !== "string" || typeof v.role !== "string" || typeof v.at !== "number")
    return undefined;
  const reason = parseReason(v.reason);
  if (reason === undefined) return undefined;
  const version = text(v.version, 40);
  const line = text(v.line, 140);
  return {
    id: v.id.slice(0, 64),
    repo: v.repo.slice(0, 140),
    ...(version === undefined ? {} : { version }),
    thread: v.thread.slice(0, 128),
    role: v.role.slice(0, 40),
    at: v.at,
    reason,
    ...(line === undefined ? {} : { line }),
  };
}

const THREAD_LINK = /^https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]{1,60}$/;

function parseAskedBy(v: unknown): AskedBy | undefined {
  if (!isObject(v) || typeof v.thread !== "string" || typeof v.role !== "string") return undefined;
  if (typeof v.at !== "number" || typeof v.pickedUpAt !== "number" || typeof v.recognised !== "boolean")
    return undefined;
  const link = typeof v.threadLink === "string" && THREAD_LINK.test(v.threadLink) ? v.threadLink : undefined;
  const version = text(v.version, 40);
  const line = text(v.line, 140);
  return {
    thread: v.thread.slice(0, 128),
    role: v.role.slice(0, 40),
    at: v.at,
    pickedUpAt: v.pickedUpAt,
    recognised: v.recognised,
    ...(link === undefined ? {} : { threadLink: link }),
    ...(version === undefined ? {} : { version }),
    ...(line === undefined ? {} : { line }),
  };
}

const HTTPS = /^https:\/\//;

function parseSettled(v: unknown): ReleaseEntry["settled"] {
  if (!isObject(v) || typeof v.at !== "number" || !Number.isFinite(v.at)) return undefined;
  const link = typeof v.link === "string" && HTTPS.test(v.link) ? v.link.slice(0, 300) : undefined;
  return { at: v.at, ...(link === undefined ? {} : { link }) };
}

function parseLatest(v: unknown): Record<string, LatestRelease> {
  if (!isObject(v)) return {};
  const found = new Map<string, LatestRelease>();
  for (const [repo, block] of Object.entries(v).slice(0, 50)) {
    if (!REPO_KEY.test(repo) || !isObject(block)) continue;
    if (typeof block.version !== "string" || typeof block.at !== "number") continue;
    const address: unknown = block.link;
    const install = parseInstall(block.install);
    const one: LatestRelease = {
      version: block.version.slice(0, 40),
      at: block.at,
      ...(typeof address === "string" && HTTPS.test(address) ? { link: address.slice(0, 300) } : {}),
      ...(install === undefined ? {} : { install }),
    };
    found.set(repo, one);
  }
  return Object.fromEntries(found);
}

function parseEntry(v: unknown): ReleaseEntry | undefined {
  if (!isObject(v)) return undefined;
  const { id, repo, version, sha, notes, state } = v;
  if (typeof id !== "string" || typeof repo !== "string" || typeof version !== "string") return undefined;
  if (typeof sha !== "string" || typeof notes !== "string" || typeof state !== "string") return undefined;
  if (!STATES.includes(state) || !Array.isArray(v.checks)) return undefined;
  const reason = text(v.reason, 600);
  const link = typeof v.link === "string" && /^https:\/\//.test(v.link) ? v.link.slice(0, 300) : undefined;
  const lastTag = text(v.lastTag, 40);
  const askedBy = parseAskedBy(v.askedBy);
  const install = parseInstall(v.install);
  const settled = parseSettled(v.settled);
  return {
    id: id.slice(0, 64),
    repo: repo.slice(0, 140),
    version: version.slice(0, 40),
    sha: sha.slice(0, 40),
    notes: notes.slice(0, MAX_NOTES),
    state: state as ReleaseState,
    checks: v.checks.map(parseCheck).filter((c): c is ReleaseCheck => c !== undefined),
    ...(reason === undefined ? {} : { reason }),
    ...(link === undefined ? {} : { link }),
    releaseWorkflows: Array.isArray(v.releaseWorkflows)
      ? v.releaseWorkflows.filter((w): w is string => typeof w === "string").map((w) => w.slice(0, 100))
      : [],
    immutableReleases: v.immutableReleases === true,
    ...(lastTag === undefined ? {} : { lastTag }),
    suggested: v.suggested === true,
    ...(askedBy === undefined ? {} : { askedBy }),
    ...(install === undefined ? {} : { install }),
    ...(settled === undefined ? {} : { settled }),
  };
}

const REPO_KEY = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const DEVICE = /^[A-Za-z0-9][A-Za-z0-9 -]{0,23}$/;

function parseInstalls(v: unknown): Record<string, InstallView> | undefined {
  if (!isObject(v)) return undefined;
  const found = Object.entries(v)
    .slice(0, 50)
    .flatMap(([repo, block]) => {
      const install = REPO_KEY.test(repo) ? parseInstall(block) : undefined;
      return install === undefined ? [] : [[repo, install] as const];
    });
  return found.length === 0 ? undefined : Object.fromEntries(found);
}

/** Reads the office's releases with a strict shape check; anything else is dropped, never trusted. */
export function parseReleasesView(value: unknown): ReleasesView | undefined {
  if (
    !isObject(value) ||
    !Array.isArray(value.open) ||
    !Array.isArray(value.held) ||
    !Array.isArray(value.done)
  )
    return undefined;
  const installs = parseInstalls(value.installs);
  const entries = (list: unknown[]) => list.map(parseEntry).filter((e): e is ReleaseEntry => e !== undefined);
  return {
    open: entries(value.open),
    held: entries(value.held),
    done: entries(value.done),
    history: Array.isArray(value.history) ? value.history.filter(isObject).slice(0, 50) : [],
    projects: Array.isArray(value.projects)
      ? value.projects
          .filter((p): p is string => typeof p === "string" && /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(p))
          .slice(0, 50)
      : [],
    asked: Array.isArray(value.asked)
      ? value.asked
          .slice(0, 20)
          .map(parseHeld)
          .filter((h): h is HeldRequest => h !== undefined)
      : [],
    askedDropped: count(value.askedDropped),
    refusedToday: count(value.refusedToday),
    latest: parseLatest(value.latest),
    connecting: parseConnectCards(value.connecting),
    ...(installs === undefined ? {} : { installs }),
    ...(typeof value.computerName === "string" && DEVICE.test(value.computerName)
      ? { computerName: value.computerName }
      : {}),
  };
}

export type CardKind = "ready" | "stopped" | "not-connected" | "done";

/** Which of the card's looks a release has: a failed connection check is its own look. */
export function cardKind(entry: ReleaseEntry): CardKind {
  if (entry.state === "done") return "done";
  if (entry.state === "ready") return "ready";
  const notConnected = entry.checks.some((c) => c.id === "connected" && !c.ok);
  return notConnected ? "not-connected" : "stopped";
}

/** The releases that wait for you: a ready card to press, or a stopped one to read and check again. */
export function releaseNeedsYou(view: ReleasesView): readonly ReleaseEntry[] {
  // A card whose version is already out waits for nothing: it only says so, then closes.
  return view.open.filter((entry) => entry.settled === undefined);
}

/** The project's own name: what follows the owner in "owner/name". */
export const projectOf = (repo: string): string => repo.split("/")[1] ?? repo;

export type Approval = "card" | "thread";

/** One release in the history: when, which project, which version, who approved. No notes, no tokens. */
export interface ReleaseHistoryRow {
  readonly at: number;
  readonly repo: string;
  readonly version: string;
  readonly approval?: Approval;
  readonly link?: string;
  /** Why the card left (clean-up-stale-release-cards). Left out for a release that went out. */
  readonly closed?: ClosedReason;
  /** For replaced and superseded: the version that took its place. */
  readonly byVersion?: string;
  /** For expired: the reason the card had stopped for. */
  readonly stopReason?: string;
}

export type ClosedReason = "replaced" | "superseded" | "expired";
const CLOSED: readonly unknown[] = ["replaced", "superseded", "expired"];

const APPROVALS: readonly unknown[] = ["card", "thread"];

function historyRow(v: Record<string, unknown>): ReleaseHistoryRow | undefined {
  const closed = CLOSED.includes(v.result) ? (v.result as ClosedReason) : undefined;
  if (v.action !== "publish" || (closed === undefined && v.result !== "published" && v.result !== "drafted"))
    return undefined;
  if (typeof v.at !== "number" || typeof v.repo !== "string" || typeof v.version !== "string")
    return undefined;
  const approval = APPROVALS.includes(v.approval) ? (v.approval as Approval) : undefined;
  const link = typeof v.link === "string" && /^https:\/\//.test(v.link) ? v.link.slice(0, 300) : undefined;
  const byVersion = typeof v.byVersion === "string" ? v.byVersion.slice(0, 40) : undefined;
  const stopReason =
    typeof v.reason === "string" && v.reason.trim() !== "" ? v.reason.slice(0, 200) : undefined;
  return {
    at: v.at,
    repo: v.repo.slice(0, 140),
    version: v.version.slice(0, 40),
    ...(closed === undefined ? {} : { closed }),
    ...(closed === undefined || byVersion === undefined ? {} : { byVersion }),
    ...(closed !== "expired" || stopReason === undefined ? {} : { stopReason }),
    ...(approval === undefined ? {} : { approval }),
    ...(link === undefined ? {} : { link }),
  };
}

/** Every release Rosa made, newest first. Looks that changed nothing are left out. */
export function releaseHistory(view: ReleasesView): readonly ReleaseHistoryRow[] {
  return view.history.map(historyRow).filter((r): r is ReleaseHistoryRow => r !== undefined);
}

export interface ProjectRelease {
  readonly repo: string;
  /** Whether Rosa's App is installed and the main line needs a pull request. */
  readonly connected: "yes" | "no" | "unknown";
  /** The words of the failed connection check, to show what to fix. */
  readonly missing?: string;
  readonly mainLine: "green" | "failing" | "unknown";
  readonly last?: ReleaseHistoryRow;
  /** Versions Rosa holds notes for. */
  readonly held: readonly string[];
}

/** One line per project on Rosa's list, from what she last saw there. Nothing here is guessed. */
export function releaseProjects(view: ReleasesView): readonly ProjectRelease[] {
  const cards = [...view.open, ...view.held, ...view.done];
  const releases = releaseHistory(view).filter((r) => r.closed === undefined);
  return view.projects.map((repo) => {
    // The cards are newest last in each list; the most recent open one is the freshest look.
    const card = [...view.open].reverse().find((e) => e.repo === repo) ?? cards.find((e) => e.repo === repo);
    const connection = card?.checks.find((c) => c.id === "connected");
    const main = card?.checks.find((c) => c.id === "main-green");
    const looked = view.history.some((h) => h.repo === repo && h.action === "inspect" && h.result === "ok");
    const connected: ProjectRelease["connected"] =
      connection !== undefined
        ? connection.ok
          ? "yes"
          : "no"
        : looked || releases.some((r) => r.repo === repo)
          ? "yes"
          : "unknown";
    const last = releases.find((r) => r.repo === repo);
    return {
      repo,
      connected,
      ...(connection !== undefined && !connection.ok ? { missing: connection.reason } : {}),
      mainLine: main === undefined ? "unknown" : main.ok ? "green" : "failing",
      ...(last === undefined ? {} : { last }),
      held: view.held.filter((e) => e.repo === repo).map((e) => e.version),
    };
  });
}

export type FlagKind = "waiting" | "stopped" | "held" | "done";

export interface BoardFlag {
  readonly repo: string;
  readonly kind: FlagKind;
}

/**
 * One flag per project on Rosa's cork board, from what the office knows now. Waiting (a ready release needs you)
 * beats stopped, held, and done; a project she has never released in and has nothing open for has no flag.
 */
export function boardFlags(view: ReleasesView): readonly BoardFlag[] {
  const released = new Set(
    releaseHistory(view)
      .filter((r) => r.closed === undefined)
      .map((r) => r.repo),
  );
  const flags: BoardFlag[] = [];
  for (const repo of view.projects) {
    const open = view.open.filter((e) => e.repo === repo);
    const kind: FlagKind | undefined = open.some((e) => e.state === "ready")
      ? "waiting"
      : open.length > 0
        ? "stopped"
        : view.held.some((e) => e.repo === repo)
          ? "held"
          : released.has(repo)
            ? "done"
            : undefined;
    if (kind !== undefined) flags.push({ repo, kind });
  }
  return flags;
}

/** How many releases History shows before the "Show older" button. */
export const HISTORY_SHOWN = 3;

/**
 * The releases for History: every project's latest is left out (its own block shows it), the rest newest first.
 * `older` is how many more the "Show older" button opens.
 */
export function shortHistory(view: ReleasesView): {
  readonly shown: readonly ReleaseHistoryRow[];
  readonly older: readonly ReleaseHistoryRow[];
} {
  const rest = releaseHistory(view).filter((row) => {
    const latest = new Map(Object.entries(view.latest)).get(row.repo);
    return row.closed !== undefined || latest === undefined || latest.version !== row.version;
  });
  return { shown: rest.slice(0, HISTORY_SHOWN), older: rest.slice(HISTORY_SHOWN) };
}
