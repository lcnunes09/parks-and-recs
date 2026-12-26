/** A job that holds the office this long (in milliseconds) is told to the terminal by name. */
const SLOW_MS = 2_000;
/** Only the latest slow jobs are remembered, so this never grows. */
const KEEP = 20;

export interface BusyJobsDeps {
  readonly now: () => number;
  readonly log: (line: string) => void;
  readonly slowMs?: number;
}

interface SlowJob {
  readonly name: string;
  readonly ms: number;
  readonly endedAt: number;
}

/**
 * Names what keeps the office busy. The office does all its work on one main thread, so a job that runs for seconds
 * without a break stops every window, the relay line and every GitHub read. Wrapping a job here times it, and a slow
 * one is told to the terminal by name, so a stop can be traced to the job that caused it. It changes nothing about the
 * job: its result and its errors pass through, and a failing log never stops it.
 */
export class BusyJobs {
  private readonly deps: BusyJobsDeps;
  private readonly slow: SlowJob[] = [];

  constructor(deps: BusyJobsDeps) {
    this.deps = deps;
  }

  /** Runs `job` now and times it. Only the part that runs without a break counts, so pass only the synchronous work. */
  run<T>(name: string, job: () => T): T {
    const started = this.deps.now();
    try {
      return job();
    } finally {
      this.finished(name, started);
    }
  }

  /** The slowest named job that ended since `since`, as "name (N s)", or undefined when none was slow. */
  blame(since: number): string | undefined {
    let worst: SlowJob | undefined;
    for (const job of this.slow) {
      if (job.endedAt > since && (worst === undefined || job.ms > worst.ms)) worst = job;
    }
    return worst === undefined ? undefined : `${worst.name} (${seconds(worst.ms)} s)`;
  }

  private finished(name: string, started: number): void {
    const ended = this.deps.now();
    const ms = ended - started;
    if (ms < (this.deps.slowMs ?? SLOW_MS)) return;
    this.slow.push({ name, ms, endedAt: ended });
    if (this.slow.length > KEEP) this.slow.shift();
    try {
      this.deps.log(`The office was busy for ${seconds(ms)} s with: ${name}.`);
    } catch {
      // A diagnostic must never stop the office.
    }
  }
}

const seconds = (ms: number): string => String(Math.round(ms / 1000));
