import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import { REPO_NAME } from "./github-port.ts";
import type { HistoryRow, ReleaseHistory } from "./history.ts";
import type { ReleaseDesk, ReleaseEntry } from "./release-desk.ts";

export interface ReleasesView {
  readonly open: readonly ReleaseEntry[];
  readonly held: readonly ReleaseEntry[];
  readonly done: readonly ReleaseEntry[];
  readonly history: readonly HistoryRow[];
  /** The projects on Rosa's list. */
  readonly projects: readonly string[];
}

/** What Rosa may ask: a project, and optionally a version and the pull requests that must go in first. */
export interface ReleaseRequestBody {
  readonly repo: string;
  readonly version?: string;
  readonly mustGoFirst?: readonly number[];
}

/** What the owner presses in an office window. Only a window can send these (never an HTTP route). */
export type ReleasePress =
  | { readonly action: "release" | "not-now" | "check-again"; readonly id: string }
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
  if (action === "release" || action === "not-now" || action === "check-again") return { action, id };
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

  constructor(deps: {
    desk: ReleaseDesk;
    history: ReleaseHistory;
    bus: EventBus<OfficeMessage>;
    projects: readonly string[];
  }) {
    this.#projects = deps.projects;
    this.#desk = deps.desk;
    this.#history = deps.history;
    this.#bus = deps.bus;
  }

  view(): ReleasesView {
    return { ...this.#desk.view(), history: this.#history.list(50), projects: this.#projects };
  }

  async request(body: ReleaseRequestBody): Promise<ReleaseEntry> {
    const entry = await this.#desk.request(body);
    this.#bus.publish({ kind: "releases_changed" });
    return entry;
  }

  async press(press: ReleasePress): Promise<void> {
    if (press.action === "edit") {
      await this.#desk.edit(press.id, {
        ...(press.version === undefined ? {} : { version: press.version }),
        ...(press.notes === undefined ? {} : { notes: press.notes }),
      });
    } else if (press.action === "release") await this.#desk.release(press.id);
    else if (press.action === "check-again") await this.#desk.checkAgain(press.id);
    else this.#desk.notNow(press.id);
    this.#bus.publish({ kind: "releases_changed" });
  }
}
