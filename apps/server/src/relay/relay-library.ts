import type { LibraryAddressView, LibraryRecord } from "@parks-and-recs/core";
import { failureDelay, unavailable } from "./backoff.ts";
import type { RelaySettings } from "./relay-collector.ts";
import type { Fetcher } from "./relay-release-requests.ts";

/** Ask the relay about the library this often (the relay's free daily read allowance kept in mind). */
export const LIBRARY_POLL_MS = 60_000;
/** With the line open, news arrives on it, so asking is only a safety net. */
export const LIBRARY_LISTENING_MS = 5 * 60_000;

export interface LibrarySyncDeps {
  /** What this office holds now, one record per agent. */
  readonly records: () => readonly LibraryRecord[];
  /** Takes one record from the relay through the library's own checks; true when it changed anything. */
  readonly adopt: (raw: unknown) => boolean;
  readonly fetchAgents: (after: number) => Promise<unknown>;
  /**
   * Sends one agent to the relay with the computer key. True when the relay holds it or will not take more;
   * false when it refused for good (too big, wrong key), so the agents after it still go. Rejects when the relay
   * cannot be reached. Left out when this computer has no key: nothing is sent.
   */
  readonly put?: (record: LibraryRecord) => Promise<boolean>;
  readonly listening?: () => boolean;
}

const stamp = (record: LibraryRecord): string => `${String(record.version)}:${String(record.changedAt)}`;

/**
 * Keeps the owner's agent library the same on every computer and at the shared address (shared-agent-library). The
 * office only calls out: it reads what changed elsewhere and sends what changed here; it opens no port. The relay is
 * not trusted, so everything it lists goes through the library's own checks, and only a newer version is kept.
 */
export class LibrarySync {
  readonly #deps: LibrarySyncDeps;
  #cursor = 0;
  #failures = 0;
  /** What the relay is known to hold for each agent (what it sent us, or what we sent it): "version:changedAt". */
  readonly #known = new Map<string, string>();

  constructor(deps: LibrarySyncDeps) {
    this.#deps = deps;
  }

  /** One round: read what changed elsewhere, then send what changed here. Returns how long to wait. */
  async pollOnce(): Promise<number> {
    try {
      await this.#pull();
      await this.#push();
    } catch (error) {
      this.#failures += 1;
      return failureDelay(this.#failures, error);
    }
    this.#failures = 0;
    return this.#deps.listening?.() === true ? LIBRARY_LISTENING_MS : LIBRARY_POLL_MS;
  }

  async #pull(): Promise<void> {
    const page = await this.#deps.fetchAgents(this.#cursor);
    const list =
      typeof page === "object" && page !== null && "agents" in page && Array.isArray(page.agents)
        ? (page.agents as unknown[])
        : undefined;
    if (list === undefined) throw new Error("not a list of agents");
    let highest = this.#cursor;
    for (const row of list) {
      if (typeof row !== "object" || row === null || !("seq" in row) || !Number.isSafeInteger(row.seq))
        continue;
      highest = Math.max(highest, row.seq as number);
      if ("record" in row) this.#deps.adopt(row.record);
    }
    // What the relay listed is what it holds: never send it back (a record that did not pass the checks is dropped).
    const now = new Map(this.#deps.records().map((record) => [record.slug, record]));
    for (const row of list) {
      const raw = typeof row === "object" && row !== null && "record" in row ? row.record : undefined;
      const slug = typeof raw === "object" && raw !== null && "slug" in raw ? raw.slug : undefined;
      const local = typeof slug === "string" ? now.get(slug) : undefined;
      if (local !== undefined && stamp(local) === stampOf(raw)) this.#known.set(local.slug, stamp(local));
    }
    this.#cursor = highest;
  }

  async #push(): Promise<void> {
    const put = this.#deps.put;
    if (put === undefined) return;
    for (const record of this.#deps.records()) {
      // An untouched shipped default (changedAt 0) is on every computer already: it would only use a relay slot,
      // and an older computer would read it as an edit. Only agents edited or added here go out.
      if (record.changedAt === 0) continue;
      if (this.#known.get(record.slug) === stamp(record)) continue;
      // Either way it is not asked again until it changes: sent, or refused for good.
      await put(record);
      this.#known.set(record.slug, stamp(record));
    }
  }
}

function stampOf(raw: unknown): string {
  if (typeof raw !== "object" || raw === null) return "";
  const { version, changedAt } = raw as { version?: unknown; changedAt?: unknown };
  return `${String(version)}:${String(changedAt)}`;
}

/** Lists what changed on the relay after `after` (the read key). Rejects when it cannot be reached. */
export function fetchLibraryFromRelay(
  settings: RelaySettings,
  doFetch: Fetcher = fetch,
  timeoutMs = 5_000,
): (after: number) => Promise<unknown> {
  return async (after) => {
    const response = await doFetch(`${settings.url}/library?after=${String(after)}`, {
      headers: { authorization: `Bearer ${settings.readKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw unavailable(response);
    return (await response.json()) as unknown;
  };
}

/** Sends one agent to the relay with the computer key (the only key that may write). */
export function putLibraryAgentOnRelay(
  settings: RelaySettings,
  computerKey: string,
  doFetch: Fetcher = fetch,
  timeoutMs = 5_000,
): (record: LibraryRecord) => Promise<boolean> {
  return async (record) => {
    const response = await doFetch(`${settings.url}/library/${record.slug}`, {
      method: "PUT",
      headers: { authorization: `Bearer ${computerKey}`, "content-type": "application/json" },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(timeoutMs),
    });
    // The relay says 429 once it holds forty agents: not a failure to try again soon, so the caller marks it as
    // handled (like a sent one) and leaves it alone until the agent changes.
    if (response.status === 429) return true;
    // Too big, malformed or the wrong key: asking again changes nothing, so say so and let the next agent go.
    if ([400, 401, 403, 413, 422].includes(response.status)) return false;
    if (!response.ok) throw unavailable(response);
    return true;
  };
}

/**
 * What a window is told about the library address. Without a computer key (or a relay) nothing is shared, so the
 * answer is "needs sharing"; a relay that does not answer is "unavailable". The address is the relay's own web
 * address plus the 32-hex word; threads add `/index` or `/<agent>` themselves.
 */
export function libraryAddressView(
  settings: RelaySettings | undefined,
  computerKey: string | undefined,
  doFetch: Fetcher = fetch,
): {
  readonly read: () => Promise<LibraryAddressView>;
  readonly replace: () => Promise<LibraryAddressView>;
} {
  const ask = (replace: boolean) => async (): Promise<LibraryAddressView> => {
    if (settings === undefined || computerKey === undefined) return { state: "needs-sharing" };
    try {
      const id = await libraryAddressOnRelay(settings, computerKey, doFetch)(replace);
      return { state: "ready", address: `${settings.url}/l/${id}` };
    } catch {
      return { state: "unavailable" };
    }
  };
  return { read: ask(false), replace: ask(true) };
}

/**
 * The address the office remembers for the Connections copy after the relay answered: a new one replaces it, a relay
 * that is only briefly silent leaves it alone, and only "needs sharing" (no key, nothing shared) forgets it.
 */
export function rememberedAddress(
  previous: string | undefined,
  view: LibraryAddressView,
): string | undefined {
  if (view.state === "ready") return view.address;
  return view.state === "unavailable" ? previous : undefined;
}

/** The unlisted address word of the shared library, asked with the computer key; `replace` makes a new one. */
export function libraryAddressOnRelay(
  settings: RelaySettings,
  computerKey: string,
  doFetch: Fetcher = fetch,
  timeoutMs = 5_000,
): (replace: boolean) => Promise<string> {
  return async (replace) => {
    const response = await doFetch(`${settings.url}/library/address`, {
      method: replace ? "POST" : "GET",
      headers: { authorization: `Bearer ${computerKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw unavailable(response);
    const body = (await response.json()) as unknown;
    const id = typeof body === "object" && body !== null && "id" in body ? body.id : undefined;
    if (typeof id !== "string" || !/^[0-9a-f]{32}$/.test(id)) throw new Error("not an address");
    return id;
  };
}
