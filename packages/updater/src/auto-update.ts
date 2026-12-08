/* eslint-disable security/detect-object-injection --
   Every key here comes from a closed list (a Step, a Result, a retry number), never from outside input. */
import { updateStatus, type StuckStep, type UpdateFacts } from "./update-status.ts";

/*
 * The opt-in automatic mode (automatic-updates). Off until you turn it on. When on, one "round" checks what is
 * waiting and applies only what is safe, in a fixed order, through small ports (so every guard is tested without git,
 * wrangler or a network): bring in merged changes (fast-forward only), install packages, put the relay and cloud
 * reporter online (their own guards decide: clean main, signed-in Cloudflare), and switch to a new release only at
 * a quiet moment. It never publishes a release, never touches a branch that is not a clean main, and stops after a
 * few failed tries instead of trying forever.
 *
 * Nothing it keeps or prints holds a key, token or account detail: history entries are built from fixed words only.
 */

/** Waits after the 1st and 2nd failure of the same step (1 and 5 minutes); the 3rd failure stops it. */
export const RETRY_WAITS_MS = [60_000, 5 * 60_000] as const;
export const MAX_TRIES = 3;
/** An agent counts as idle after this long without activity. */
export const QUIET_AFTER_MS = 5 * 60_000;
/** After this long waiting for quiet, a restart goes ahead when only reports (never an open approval) are left. */
export const MAX_RESTART_WAIT_MS = 4 * 60 * 60_000;
/** How long the history keeps entries. */
export const HISTORY_DAYS = 30;
export type Step = StuckStep;

export interface StepFailure {
  readonly count: number;
  /** Earliest time to try again (ISO), or undefined once it stopped. */
  readonly nextAt?: string;
}

export interface AutoState {
  readonly on: boolean;
  /** Set while a new release is installed but the office has not been restarted yet, as the time it started waiting. */
  readonly restartWaitingSince?: string;
  readonly failures: Readonly<Partial<Record<Step, StepFailure>>>;
}

export const FRESH_STATE: AutoState = { on: false, failures: {} };

/** The words history may use. Free text never reaches it, so a key or account detail has nowhere to hide. */
export const WHAT = {
  bring_in_changes: "Brought in the merged changes",
  install_dependencies: "Installed the project's packages",
  relay_and_reporter: "Put the relay and cloud reporter online",
  release: "Updated to the new release",
} as const satisfies Record<Step, string>;
export const REASON = {
  not_clean: "The project folder has unsaved changes or is not on the main version",
  cannot_fast_forward: "Your copy could only be brought up to date by combining different histories",
  failed: "The step did not finish",
  stopped: "Stopped after several tries",
  waiting_for_quiet: "Waiting for a quiet moment to restart",
} as const;
export type Reason = keyof typeof REASON;
export type Result = "done" | "failed" | "skipped" | "waiting";

export interface HistoryEntry {
  readonly at: string;
  readonly what: Step;
  readonly computer: string;
  readonly result: Result;
  readonly reason?: Reason;
}

/** The entries of the last 30 days, newest first. Anything not in the fixed vocabulary is dropped. */
export function pruneHistory(entries: readonly HistoryEntry[], now: number): HistoryEntry[] {
  const oldest = now - HISTORY_DAYS * 24 * 60 * 60_000;
  return entries
    .filter((entry) => entry.what in WHAT && (entry.reason === undefined || entry.reason in REASON))
    .filter((entry) => Date.parse(entry.at) >= oldest)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** One history entry in plain words, as the office will read it back. */
export function describeEntry(entry: HistoryEntry): string {
  const outcome = { done: "done", failed: "did not work", skipped: "skipped", waiting: "waiting" }[
    entry.result
  ];
  return `${WHAT[entry.what]}: ${outcome}${entry.reason === undefined ? "" : `. ${REASON[entry.reason]}`}.`;
}

export interface QuietInputs {
  /** Milliseconds since an agent last did anything, or undefined when nobody has. */
  readonly idleForMs: number | undefined;
  readonly approvalOpen: boolean;
  readonly waitingForMs: number;
  /** You asked for the restart now. */
  readonly requested: boolean;
}

/** Whether a restart may go ahead now. An approval you have not answered always holds it back, even when you ask. */
export function mayRestart({ idleForMs, approvalOpen, waitingForMs, requested }: QuietInputs): boolean {
  if (approvalOpen) return false;
  if (requested) return true;
  return idleForMs === undefined || idleForMs >= QUIET_AFTER_MS || waitingForMs >= MAX_RESTART_WAIT_MS;
}

/** The state after a step failed: counted, with the longer wait, or stopped after the last try. */
export function afterFailure(state: AutoState, step: Step, now: number): AutoState {
  const count = (state.failures[step]?.count ?? 0) + 1;
  const wait = count >= MAX_TRIES ? undefined : RETRY_WAITS_MS[count - 1];
  const failure: StepFailure =
    wait === undefined ? { count } : { count, nextAt: new Date(now + wait).toISOString() };
  return { ...state, failures: { ...state.failures, [step]: failure } };
}

export function afterSuccess(state: AutoState, step: Step): AutoState {
  const { [step]: _done, ...rest } = state.failures;
  return { ...state, failures: rest };
}

const stopped = (state: AutoState, step: Step) => (state.failures[step]?.count ?? 0) >= MAX_TRIES;
const tooEarly = (state: AutoState, step: Step, now: number) => {
  const next = state.failures[step]?.nextAt;
  return next !== undefined && Date.parse(next) > now;
};

export interface AutoPorts {
  readonly state: { read(): Promise<AutoState>; write(state: AutoState): Promise<void> };
  readonly history: { append(entry: HistoryEntry): Promise<void> };
  readonly facts: { gather(): Promise<UpdateFacts> };
  readonly steps: {
    /** `git pull --ff-only`. */
    pullFastForward(): Promise<"done" | "cannot_fast_forward" | "failed">;
    installDependencies(): Promise<boolean>;
    /** The relay and cloud reporter steps, each guarded on its own; never throws. */
    syncCloud(): Promise<void>;
    /** Installs the new release and restarts the office onto it. */
    updateRelease(): Promise<boolean>;
  };
  readonly office: {
    idleForMs(): Promise<number | undefined>;
    approvalOpen(): Promise<boolean>;
  };
  readonly computer: string;
  now(): number;
}

export type RoundOutcome = "off" | "cannot_check" | "nothing" | "blocked" | "applied" | "waiting_for_quiet";

/** Runs one check-and-apply round. Never throws; every failure is counted and then stops after a few tries. */
export async function autoUpdateRound(
  ports: AutoPorts,
  options: { restartNow?: boolean } = {},
): Promise<RoundOutcome> {
  let state = await ports.state.read();
  if (!state.on) return "off";
  const note = (what: Step, result: Result, reason?: Reason) =>
    ports.history.append({
      at: new Date(ports.now()).toISOString(),
      what,
      computer: ports.computer,
      result,
      ...(reason !== undefined ? { reason } : {}),
    });
  const save = async (next: AutoState) => {
    state = next;
    await ports.state.write(next);
  };
  const attempt = async (step: Step, run: () => Promise<boolean | "skip">): Promise<boolean> => {
    if (stopped(state, step) || tooEarly(state, step, ports.now())) return false;
    const ok = await run().catch(() => false);
    // "skip" is not a failure to retry (it needs you), so it is neither counted nor recorded here.
    if (ok === "skip") return false;
    if (ok) {
      await save(afterSuccess(state, step));
      await note(step, "done");
    } else {
      await save(afterFailure(state, step, ports.now()));
      const last = stopped(state, step);
      await note(step, "failed", last ? "stopped" : "failed");
    }
    return ok;
  };

  const facts = await ports.facts.gather();
  if (facts.checkFailed || facts.codeBehind === undefined) return "cannot_check";
  const waiting = {
    code: facts.codeBehind > 0,
    release: facts.releaseBehind === true || state.restartWaitingSince !== undefined,
    cloud: facts.relayConfigured && (facts.relayBehind === true || facts.reporterBehind === true),
  };
  if (!waiting.code && !waiting.release && !waiting.cloud) return "nothing";

  if (facts.clone?.ok === false) {
    await note("bring_in_changes", "skipped", "not_clean");
    return "blocked";
  }

  let applied = false;
  if (waiting.code) {
    const seen: { diverged: boolean } = { diverged: false };
    const pulled = await attempt("bring_in_changes", async () => {
      const answer = await ports.steps.pullFastForward();
      seen.diverged = answer === "cannot_fast_forward";
      return seen.diverged ? "skip" : answer === "done";
    });
    if (seen.diverged) {
      // Not a failure to retry: it needs you. Say why once and carry no count.
      await save(afterSuccess(state, "bring_in_changes"));
      await note("bring_in_changes", "skipped", "cannot_fast_forward");
      return "blocked";
    }
    if (!pulled) return "blocked";
    applied = true;
    if (!(await attempt("install_dependencies", () => ports.steps.installDependencies()))) return "blocked";
  }
  if (waiting.cloud || waiting.code) {
    // Own guards decide each of its steps; a failed one shows in the facts next time, so look again after.
    if (!stopped(state, "relay_and_reporter") && !tooEarly(state, "relay_and_reporter", ports.now())) {
      await ports.steps.syncCloud();
      const after = await ports.facts.gather();
      const behind = after.relayConfigured && (after.relayBehind === true || after.reporterBehind === true);
      if (behind && after.cloudflareSignedIn === false) {
        // Blocked on you, not failed: the status names signing in, and nothing is counted against the step.
      } else if (behind) {
        await save(afterFailure(state, "relay_and_reporter", ports.now()));
        await note(
          "relay_and_reporter",
          "failed",
          stopped(state, "relay_and_reporter") ? "stopped" : "failed",
        );
      } else if (waiting.cloud) {
        await save(afterSuccess(state, "relay_and_reporter"));
        await note("relay_and_reporter", "done");
        applied = true;
      }
    }
  }
  if (waiting.release) {
    const since = state.restartWaitingSince ?? new Date(ports.now()).toISOString();
    if (state.restartWaitingSince === undefined) await save({ ...state, restartWaitingSince: since });
    const go = mayRestart({
      idleForMs: await ports.office.idleForMs(),
      approvalOpen: await ports.office.approvalOpen(),
      waitingForMs: ports.now() - Date.parse(since),
      requested: options.restartNow === true,
    });
    if (!go) {
      await note("release", "waiting", "waiting_for_quiet");
      return "waiting_for_quiet";
    }
    if (await attempt("release", () => ports.steps.updateRelease())) {
      const { restartWaitingSince: _gone, ...rest } = state;
      await save(rest);
      applied = true;
    }
  }
  return applied ? "applied" : "blocked";
}

/** The status the office shows, given the facts and what is stuck. Kept here so the round and the screen agree. */
export function statusWith(facts: UpdateFacts, state: AutoState) {
  const stuck = (Object.keys(state.failures) as Step[]).find((step) => stopped(state, step));
  return updateStatus({ ...facts, autoOn: state.on, ...(stuck !== undefined ? { stuck } : {}) });
}
