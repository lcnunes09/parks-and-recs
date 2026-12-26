import { monitorEventLoopDelay } from "node:perf_hooks";
import { lookup } from "node:dns/promises";

/** What the office itself can measure about its own network standing, in one plain line for the terminal. */
export interface OfficeProbe {
  /** Looks up the address of a host from inside this process (what a fetch does first). */
  readonly lookup: (host: string) => Promise<unknown>;
  readonly now: () => number;
  /** The longest pause of the office's own work since it started, in milliseconds. */
  readonly longestPauseMs: () => number;
}

/** The longest the name lookup is waited for, so a hung lookup never holds the note back or piles up. */
const LOOKUP_LIMIT_MS = 3_000;

/**
 * Why a read might time out only inside the long-running office: a name lookup that is slow in this process, or the
 * office being too busy to answer (its timers fire before its sockets are read). This measures both, right now.
 * It never throws and never waits longer than `limitMs` for the lookup.
 */
export async function officeNetworkNote(probe: OfficeProbe, limitMs = LOOKUP_LIMIT_MS): Promise<string> {
  try {
    const started = probe.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const outcome = await Promise.race([
      probe.lookup("api.github.com").then(
        () => "answered" as const,
        (error: unknown) => error,
      ),
      new Promise<"waited">((resolve) => {
        timer = setTimeout(() => {
          resolve("waited");
        }, limitMs);
      }),
    ]);
    if (timer !== undefined) clearTimeout(timer);
    const took = String(probe.now() - started);
    let lookupNote: string;
    if (outcome === "answered") lookupNote = `looking up api.github.com took ${took} ms`;
    else if (outcome === "waited")
      lookupNote = `looking up api.github.com had not finished after ${String(limitMs)} ms`;
    else {
      const code =
        typeof outcome === "object" && outcome !== null ? (outcome as { code?: unknown }).code : undefined;
      lookupNote = `looking up api.github.com failed after ${took} ms (${typeof code === "string" ? code : "no code"})`;
    }
    return `Inside the office: ${lookupNote}; the longest busy pause since the office started was ${String(Math.round(probe.longestPauseMs()))} ms.`;
  } catch {
    return "Inside the office: the check itself could not run.";
  }
}

/**
 * Wraps the terminal log: the line itself is written at once, and the office note follows when it is ready.
 * Nothing in here can throw or reject, so a diagnostic can never stop the office.
 */
export function logWithOfficeNote(
  log: (line: string) => void,
  probe: OfficeProbe,
  limitMs = LOOKUP_LIMIT_MS,
): (line: string) => void {
  return (line) => {
    try {
      log(line);
    } catch {
      return;
    }
    void officeNetworkNote(probe, limitMs)
      .then((note) => {
        log(note);
      })
      .catch(() => undefined);
  };
}

/** The real probe: the real name lookup and a running measure of how long the office stops answering. */
export function realOfficeProbe(): OfficeProbe {
  const loop = monitorEventLoopDelay({ resolution: 20 });
  loop.enable();
  return {
    lookup: (host) => lookup(host, { all: true }),
    now: () => Date.now(),
    // The most the office has ever stopped answering since it started, less the 20 ms the meter itself ticks at.
    longestPauseMs: () => {
      const longest = loop.max / 1e6 - 20;
      return Number.isFinite(longest) && longest > 0 ? longest : 0;
    },
  };
}
