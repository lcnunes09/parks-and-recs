import { parseAgentEvent, type AgentEvent } from "@parks-and-recs/core";
import { failureDelay, unavailable } from "./backoff.ts";
import { repeat, type Repeating } from "./repeat.ts";

/** How often the office asks the relay for new cloud notes while sessions are active. */
export const POLL_DELAY_MS = 5_000;
/** After this long with nothing new, the office asks less often, to stay well inside the free plan. */
export const QUIET_AFTER_MS = 10 * 60_000;
export const IDLE_DELAY_MS = 15_000;
/** With a line open to the relay, the office hears about news there and only asks now and then as a safety net. */
export const LISTENING_DELAY_MS = 5 * 60_000;
/** When the relay cannot be reached, wait longer before trying again (and longer each time it fails again). */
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
  /** When this office shares (one-office): its own computer, whose notes it already has. */
  readonly own?: { readonly device: string; readonly installId: string };
  /** Called once, when the office has read everything the relay holds and no other computer uses its name. */
  readonly onCaughtUp?: () => void;
  /** Called once, when another computer's office shares under this computer's name. */
  readonly onSameName?: () => void;
  /** True while a line to the relay is open: news arrives on it, so asking can be rare (cloud-status-in-real-time). */
  readonly listening?: () => boolean;
  /** Called when the relay starts refusing the read key (true) or lets the office in again (false); only on a change. */
  readonly onRefusedChange?: (refused: boolean) => void;
  /**
   * Runs one page of notes as a single piece of work, so the office can work out what to show once for the page
   * instead of once per note (a full page of 500 notes would otherwise stop the office for many seconds).
   */
  readonly batch?: (run: () => void) => void;
}

/**
 * The relay turned the read key away (401 or 403). Kept apart from every other failure, so "refused" always
 * means "check your key" and never "the relay is down".
 */
export class RelayRefusedError extends Error {
  constructor(status: number) {
    super(`relay refused the read key (${String(status)})`);
    this.name = "RelayRefusedError";
  }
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
  private caughtUp = false;
  private sameName = false;
  private refusedNow = false;
  private failures = 0;

  constructor(deps: RelayCollectorDeps) {
    this.deps = deps;
    this.lastNewAt = deps.now();
  }

  /** Collects one page and says how long to wait before the next ask, in milliseconds. */
  async pollOnce(): Promise<number> {
    let page: unknown;
    try {
      page = await this.deps.fetchNotes(this.cursor);
    } catch (error) {
      // Only a refusal changes what we say; a relay that is down tells us nothing about the key.
      if (error instanceof RelayRefusedError) {
        this.setRefused(true);
        return ERROR_DELAY_MS;
      }
      this.failures += 1;
      return failureDelay(this.failures, error);
    }
    if (!isPage(page)) {
      this.failures += 1;
      return failureDelay(this.failures);
    }
    this.failures = 0;
    this.setRefused(false);

    const takePage = () => {
      for (const { seq, note } of page.notes) {
        this.cursor = Math.max(this.cursor, seq);
        const parsed = parseAgentEvent(note);
        if (parsed.ok) this.take(parsed.event);
      }
    };
    if (this.deps.batch === undefined) takePage();
    else this.deps.batch(takePage);
    if (page.notes.length < PAGE_SIZE && !this.caughtUp) {
      this.caughtUp = true;
      if (!this.sameName) this.deps.onCaughtUp?.();
    }

    if (page.notes.length >= PAGE_SIZE) return 0;
    if (page.notes.length > 0) this.lastNewAt = this.deps.now();
    if (this.deps.listening?.() === true) return LISTENING_DELAY_MS;
    if (page.notes.length > 0) {
      return POLL_DELAY_MS;
    }
    return this.deps.now() - this.lastNewAt >= QUIET_AFTER_MS ? IDLE_DELAY_MS : POLL_DELAY_MS;
  }

  /** True while the relay refuses this office's read key. */
  get refused(): boolean {
    return this.refusedNow;
  }

  private setRefused(refused: boolean): void {
    if (this.refusedNow === refused) return;
    this.refusedNow = refused;
    this.deps.onRefusedChange?.(refused);
  }

  /**
   * A note without a computer's name is cloud work. A note from one of your computers keeps its name; this
   * computer's own notes are skipped, because the office recorded them when they happened.
   */
  private take(parsed: AgentEvent): void {
    const { topic: _topic, ...event } = parsed;
    if (event.device === undefined) {
      const { installId: _installId, ...cloud } = event;
      this.deps.record({ ...cloud, runsIn: "cloud" });
      return;
    }
    const { own } = this.deps;
    if (own?.device !== event.device) {
      this.deps.record(event);
      return;
    }
    if (event.installId !== own.installId && !this.sameName) {
      this.sameName = true;
      this.deps.onSameName?.();
    }
  }
}

export interface RelaySettings {
  readonly url: string;
  readonly readKey: string;
}

/** Keys are made the same way as the office key: 32 random bytes, so at least 43 characters. */
export const MIN_KEY_LENGTH = 43;

/** One `NAME=value` line of office.env, or undefined for a blank line, a comment or anything else. */
function parsedLine(line: string): { readonly name: string; readonly value: string } | undefined {
  // `export NAME=value` is a shell line too; the shell sets NAME either way.
  const text = line.trim().replace(/^export\s+/, "");
  const equals = text.indexOf("=");
  if (text.startsWith("#") || equals <= 0) return undefined;
  return { name: text.slice(0, equals).trim(), value: shellValue(text.slice(equals + 1).trim()) };
}

/** The value as the shell sees it: without one pair of surrounding quotes, or without a trailing ` # comment`. */
function shellValue(raw: string): string {
  const quote = raw[0];
  if ((quote === '"' || quote === "'") && raw.length >= 2 && raw.endsWith(quote)) return raw.slice(1, -1);
  return raw.replace(/\s+#.*$/, "");
}

/**
 * One `NAME=value` setting from office.env, or undefined when it is not there. Read the way your shell reads
 * the file (`set -a; . office.env`), so a check you run by hand uses the same value as the office: the LAST line
 * for a name wins, and quotes, `export` and a trailing comment are handled like the shell does.
 */
export function settingOf(text: string, name: string): string | undefined {
  let found: string | undefined;
  for (const line of text.split("\n")) {
    const setting = parsedLine(line);
    if (setting?.name === name) found = setting.value;
  }
  return found;
}

/** The names set on more than one line of office.env (names only, never values), so the office can say so. */
export function repeatedSettings(text: string): string[] {
  const seen = new Map<string, number>();
  for (const line of text.split("\n")) {
    const name = parsedLine(line)?.name;
    if (name !== undefined) seen.set(name, (seen.get(name) ?? 0) + 1);
  }
  return [...seen].filter(([, count]) => count > 1).map(([name]) => name);
}

/**
 * The relay's address and read key, from the office's settings file. Anything missing or unsafe means "no
 * relay": the office simply does not ask, and nothing else changes.
 */
export function relaySettings(officeEnv: string): RelaySettings | undefined {
  const url = settingOf(officeEnv, "OFFICE_RELAY_URL");
  const readKey = settingOf(officeEnv, "OFFICE_RELAY_READ_KEY");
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
    if (response.status === 401 || response.status === 403) throw new RelayRefusedError(response.status);
    if (!response.ok) throw unavailable(response);
    return (await response.json()) as NotesPage;
  };
}

/** Keeps asking until stopped, waiting as long as each ask says. */
export function startCollecting(collector: RelayCollector): Repeating {
  return repeat(() => collector.pollOnce());
}
