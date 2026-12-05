import { parseAgentEvent, type AgentEvent } from "@parks-and-recs/core";

/** How often the office asks the relay for new cloud notes while sessions are active. */
export const POLL_DELAY_MS = 5_000;
/** After this long with nothing new, the office asks less often, to stay well inside the free plan. */
export const QUIET_AFTER_MS = 10 * 60_000;
export const IDLE_DELAY_MS = 15_000;
/** When the relay cannot be reached, wait longer before trying again. */
export const ERROR_DELAY_MS = 30_000;
/** The relay hands out at most this many notes per page; a full page means there are more waiting. */
export const PAGE_SIZE = 500;

export interface NotesPage {
  readonly notes: readonly { readonly seq: number; readonly note: unknown }[];
}

export interface RelayCollectorDeps {
  /** Asks the relay for the notes after `after`. Rejects when the relay cannot be reached. */
  readonly fetchNotes: (after: number) => Promise<NotesPage>;
  /** The office's normal way in for a note: the same path as POST /events. */
  readonly record: (event: AgentEvent) => unknown;
  readonly now: () => number;
}

function isPage(value: unknown): value is NotesPage {
  if (typeof value !== "object" || value === null || !("notes" in value)) return false;
  const { notes } = value;
  return (
    Array.isArray(notes) &&
    notes.every(
      (entry: unknown) =>
        typeof entry === "object" &&
        entry !== null &&
        "seq" in entry &&
        Number.isSafeInteger(entry.seq) &&
        "note" in entry,
    )
  );
}

/**
 * Cloud sessions cannot reach the office on your computer, so they leave notes at the relay and the office
 * collects them (Cloud crew design, "The office asks; the cloud never calls in"). The relay is not trusted:
 * every note goes through the same rules as a note from this computer, is marked as from the cloud, and
 * never carries a topic. A note seen twice is harmless, because the history ignores an event id it has.
 */
export class RelayCollector {
  private readonly deps: RelayCollectorDeps;
  private cursor = 0;
  private lastNewAt: number;

  constructor(deps: RelayCollectorDeps) {
    this.deps = deps;
    this.lastNewAt = deps.now();
  }

  /** Collects one page and says how long to wait before the next ask, in milliseconds. */
  async pollOnce(): Promise<number> {
    let page: unknown;
    try {
      page = await this.deps.fetchNotes(this.cursor);
    } catch {
      return ERROR_DELAY_MS;
    }
    if (!isPage(page)) return ERROR_DELAY_MS;

    for (const { seq, note } of page.notes) {
      this.cursor = Math.max(this.cursor, seq);
      const parsed = parseAgentEvent(note);
      if (!parsed.ok) continue;
      const { topic: _topic, ...event } = parsed.event;
      this.deps.record({ ...event, runsIn: "cloud" });
    }

    if (page.notes.length >= PAGE_SIZE) return 0;
    if (page.notes.length > 0) {
      this.lastNewAt = this.deps.now();
      return POLL_DELAY_MS;
    }
    return this.deps.now() - this.lastNewAt >= QUIET_AFTER_MS ? IDLE_DELAY_MS : POLL_DELAY_MS;
  }
}

export interface RelaySettings {
  readonly url: string;
  readonly readKey: string;
}

/** Keys are made the same way as the office key: 32 random bytes, so at least 43 characters. */
const MIN_KEY_LENGTH = 43;

function valueOf(text: string, name: string): string | undefined {
  for (const line of text.split("\n")) {
    const [key, ...rest] = line.trim().split("=");
    if (key === name) return rest.join("=").trim();
  }
  return undefined;
}

/**
 * The relay's address and read key, from the office's settings file. Anything missing or unsafe means "no
 * relay": the office simply does not ask, and nothing else changes.
 */
export function relaySettings(officeEnv: string): RelaySettings | undefined {
  const url = valueOf(officeEnv, "OFFICE_RELAY_URL");
  const readKey = valueOf(officeEnv, "OFFICE_RELAY_READ_KEY");
  if (!url?.startsWith("https://") || readKey === undefined || readKey.length < MIN_KEY_LENGTH)
    return undefined;
  return { url: url.replace(/\/+$/, ""), readKey };
}

/** Asks the relay over HTTPS with the read key; gives up after a few seconds so a slow relay never piles up. */
export function fetchFromRelay(
  settings: RelaySettings,
  timeoutMs = 5_000,
): (after: number) => Promise<NotesPage> {
  return async (after) => {
    const response = await fetch(`${settings.url}/notes?after=${String(after)}`, {
      headers: { authorization: `Bearer ${settings.readKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`relay answered ${String(response.status)}`);
    return (await response.json()) as NotesPage;
  };
}

/** Keeps asking until stopped, waiting as long as each ask says. */
export function startCollecting(collector: RelayCollector): { stop(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const loop = async () => {
    const wait = await collector.pollOnce();
    if (!stopped) timer = setTimeout(() => void loop(), wait);
  };
  void loop();
  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
}
