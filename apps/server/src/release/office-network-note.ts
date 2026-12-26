import { monitorEventLoopDelay } from "node:perf_hooks";
import { lookup } from "node:dns/promises";

/** What the office itself can measure about its own network standing, in one plain line for the terminal. */
export interface OfficeProbe {
  /** Looks up the address of a host from inside this process (what a fetch does first). */
  readonly lookup: (host: string) => Promise<unknown>;
  readonly now: () => number;
  /** The longest pause of the office's own work since the last time this was read, in milliseconds. */
  readonly longestPauseMs: () => number;
}

/**
 * Why a read might time out only inside the long-running office: a name lookup that is slow in this process, or the
 * office being too busy to answer (its timers fire before its sockets are read). This measures both, right now.
 */
export async function officeNetworkNote(probe: OfficeProbe): Promise<string> {
  const started = probe.now();
  let lookupNote: string;
  try {
    await probe.lookup("api.github.com");
    lookupNote = `looking up api.github.com took ${String(probe.now() - started)} ms`;
  } catch (error) {
    const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
    lookupNote = `looking up api.github.com failed after ${String(probe.now() - started)} ms (${typeof code === "string" ? code : "no code"})`;
  }
  return `Inside the office: ${lookupNote}; the office's longest busy pause was ${String(Math.round(probe.longestPauseMs()))} ms.`;
}

/** The real probe: the real name lookup and a running measure of how long the office stops answering. */
export function realOfficeProbe(): OfficeProbe {
  const loop = monitorEventLoopDelay({ resolution: 20 });
  loop.enable();
  return {
    lookup: (host) => lookup(host, { all: true }),
    now: () => Date.now(),
    longestPauseMs: () => {
      const longest = loop.max / 1e6;
      loop.reset();
      return Number.isFinite(longest) ? longest : 0;
    },
  };
}
