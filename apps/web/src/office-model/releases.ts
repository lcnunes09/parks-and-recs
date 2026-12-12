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
  readonly lastTag?: string;
  readonly suggested: boolean;
}

export interface ReleasesView {
  readonly open: readonly ReleaseEntry[];
  readonly held: readonly ReleaseEntry[];
  readonly done: readonly ReleaseEntry[];
  readonly history: readonly Record<string, unknown>[];
}

export const NO_RELEASES: ReleasesView = { open: [], held: [], done: [], history: [] };

const MAX_NOTES = 20_000;
const STATES: readonly string[] = ["ready", "stopped", "held", "done"];
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const text = (v: unknown, max: number): string | undefined =>
  typeof v === "string" ? v.slice(0, max) : undefined;

function parseCheck(v: unknown): ReleaseCheck | undefined {
  if (!isObject(v) || typeof v.id !== "string" || typeof v.ok !== "boolean") return undefined;
  return { id: v.id.slice(0, 40), ok: v.ok, reason: text(v.reason, 400) ?? "" };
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
  };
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
  const entries = (list: unknown[]) => list.map(parseEntry).filter((e): e is ReleaseEntry => e !== undefined);
  return {
    open: entries(value.open),
    held: entries(value.held),
    done: entries(value.done),
    history: Array.isArray(value.history) ? value.history.filter(isObject).slice(0, 50) : [],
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
  return view.open;
}

/** The project's own name: what follows the owner in "owner/name". */
export const projectOf = (repo: string): string => repo.split("/")[1] ?? repo;
