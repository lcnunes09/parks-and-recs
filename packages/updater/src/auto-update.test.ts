import { describe, expect, it } from "vitest";
import {
  afterFailure,
  afterSuccess,
  autoUpdateRound,
  describeEntry,
  FRESH_STATE,
  mayRestart,
  MAX_RESTART_WAIT_MS,
  pruneHistory,
  QUIET_AFTER_MS,
  RETRY_WAITS_MS,
  statusWith,
  type AutoPorts,
  type AutoState,
  type HistoryEntry,
} from "./auto-update.ts";
import type { UpdateFacts } from "./update-status.ts";

const NOW = Date.parse("2026-12-08T10:00:00Z");
const DAY = 24 * 60 * 60_000;

const settled: UpdateFacts = {
  checkedAt: "2026-12-08T10:00:00.000Z",
  checkFailed: false,
  updating: false,
  autoOn: true,
  relayConfigured: true,
  codeBehind: 0,
  releaseBehind: false,
  unreleased: 0,
  relayBehind: false,
  reporterBehind: false,
  cloudReporter: "current",
  stableSetupConfirmed: true,
  cloudflareSignedIn: true,
  clone: { ok: true },
  otherComputers: [],
};

function fakes(
  options: {
    facts?: Partial<UpdateFacts>;
    afterSync?: Partial<UpdateFacts>;
    state?: Partial<AutoState>;
    pull?: "done" | "cannot_fast_forward" | "failed";
    install?: boolean;
    release?: boolean;
    idle?: number | undefined;
    approval?: boolean;
    throwOn?: string;
  } = {},
) {
  const calls: string[] = [];
  const history: HistoryEntry[] = [];
  let state: AutoState = { ...FRESH_STATE, on: true, ...options.state };
  let gathered = 0;
  const maybeThrow = (name: string) => {
    if (options.throwOn === name) throw new Error("boom");
  };
  const ports: AutoPorts = {
    state: {
      read: () => Promise.resolve(state),
      write: (next) => {
        state = next;
        return Promise.resolve();
      },
    },
    history: {
      append: (entry) => {
        history.push(entry);
        return Promise.resolve();
      },
    },
    facts: {
      gather: () => {
        gathered += 1;
        return Promise.resolve({ ...settled, ...options.facts, ...(gathered > 1 ? options.afterSync : {}) });
      },
    },
    steps: {
      pullFastForward: () => {
        calls.push("pull");
        maybeThrow("pull");
        return Promise.resolve(options.pull ?? "done");
      },
      installDependencies: () => {
        calls.push("install");
        return Promise.resolve(options.install ?? true);
      },
      syncCloud: () => {
        calls.push("sync-cloud");
        return Promise.resolve();
      },
      updateRelease: () => {
        calls.push("release");
        return Promise.resolve(options.release ?? true);
      },
    },
    office: {
      idleForMs: () => Promise.resolve("idle" in options ? options.idle : QUIET_AFTER_MS),
      approvalOpen: () => Promise.resolve(options.approval ?? false),
    },
    computer: "Home-PC",
    now: () => NOW,
  };
  return { ports, calls, history, state: () => state };
}

describe("autoUpdateRound: off by default", () => {
  it("changes nothing and asks for nothing when automatic updates are off", async () => {
    const { ports, calls, history } = fakes({ state: { on: false }, facts: { codeBehind: 5 } });
    expect(await autoUpdateRound(ports)).toBe("off");
    expect(calls).toEqual([]);
    expect(history).toEqual([]);
  });
});

describe("autoUpdateRound: what it applies, in order", () => {
  it("everything changed: brings in changes, installs, puts the relay and reporter online, then the release", async () => {
    const f = fakes({
      facts: { codeBehind: 3, relayBehind: true, reporterBehind: true, releaseBehind: true },
      afterSync: { relayBehind: false, reporterBehind: false },
    });
    expect(await autoUpdateRound(f.ports)).toBe("applied");
    expect(f.calls).toEqual(["pull", "install", "sync-cloud", "release"]);
    expect(f.history.map((entry) => [entry.what, entry.result])).toEqual([
      ["bring_in_changes", "done"],
      ["install_dependencies", "done"],
      ["relay_and_reporter", "done"],
      ["release", "done"],
    ]);
  });

  it("nothing waiting: nothing is done", async () => {
    const f = fakes();
    expect(await autoUpdateRound(f.ports)).toBe("nothing");
    expect(f.calls).toEqual([]);
  });

  it("cannot reach GitHub or the relay: does nothing and does not pretend", async () => {
    const f = fakes({ facts: { checkFailed: true, codeBehind: 3 } });
    expect(await autoUpdateRound(f.ports)).toBe("cannot_check");
    expect(f.calls).toEqual([]);
  });

  it("never touches a folder that is not a clean main, and says why once", async () => {
    const f = fakes({ facts: { codeBehind: 2, clone: { ok: false, why: "on another branch" } } });
    expect(await autoUpdateRound(f.ports)).toBe("blocked");
    expect(f.calls).toEqual([]);
    expect(f.history).toMatchObject([{ result: "skipped", reason: "not_clean" }]);
  });

  it("only a combining catch-up is possible: not applied, and told", async () => {
    const f = fakes({ facts: { codeBehind: 2 }, pull: "cannot_fast_forward" });
    expect(await autoUpdateRound(f.ports)).toBe("blocked");
    expect(f.calls).toEqual(["pull"]);
    expect(f.history).toMatchObject([{ result: "skipped", reason: "cannot_fast_forward" }]);
    expect(f.state().failures.bring_in_changes).toBeUndefined();
  });

  it("a signed-out Cloudflare: the other steps still finish, the relay is left for the status to name", async () => {
    const f = fakes({
      facts: { codeBehind: 1, relayBehind: true, cloudflareSignedIn: false },
    });
    await autoUpdateRound(f.ports);
    expect(f.calls).toEqual(["pull", "install", "sync-cloud"]);
    expect(f.history.map((entry) => entry.what)).toEqual(["bring_in_changes", "install_dependencies"]);
    expect(f.state().failures.relay_and_reporter).toBeUndefined();
  });

  it("never publishes a release: there is no such step among its ports", () => {
    const f = fakes();
    expect(Object.keys(f.ports.steps).sort()).toEqual([
      "installDependencies",
      "pullFastForward",
      "syncCloud",
      "updateRelease",
    ]);
  });
});

describe("autoUpdateRound: failures fix themselves or stop", () => {
  it("waits one minute after the first failure, five after the second, and stops at the third", () => {
    let state: AutoState = { ...FRESH_STATE, on: true };
    state = afterFailure(state, "release", NOW);
    expect(state.failures.release).toEqual({ count: 1, nextAt: new Date(NOW + 60_000).toISOString() });
    state = afterFailure(state, "release", NOW);
    expect(state.failures.release).toEqual({ count: 2, nextAt: new Date(NOW + 5 * 60_000).toISOString() });
    state = afterFailure(state, "release", NOW);
    expect(state.failures.release).toEqual({ count: 3 });
  });

  it("a thrown step is counted, with the first wait, and the round ends", async () => {
    const f = fakes({ facts: { codeBehind: 1 }, throwOn: "pull" });
    expect(await autoUpdateRound(f.ports)).toBe("blocked");
    expect(f.state().failures.bring_in_changes).toEqual({
      count: 1,
      nextAt: new Date(NOW + RETRY_WAITS_MS[0]).toISOString(),
    });
    expect(f.history).toMatchObject([{ what: "bring_in_changes", result: "failed", reason: "failed" }]);
  });

  it("does not try again before its wait is over", async () => {
    const f = fakes({
      facts: { codeBehind: 1 },
      state: { failures: { bring_in_changes: { count: 1, nextAt: new Date(NOW + 60_000).toISOString() } } },
    });
    await autoUpdateRound(f.ports);
    expect(f.calls).toEqual([]);
  });

  it("retries once the wait is over, and forgets the failures when it works", async () => {
    const f = fakes({
      facts: { codeBehind: 1 },
      state: { failures: { bring_in_changes: { count: 2, nextAt: new Date(NOW - 1).toISOString() } } },
    });
    await autoUpdateRound(f.ports);
    expect(f.calls).toContain("pull");
    expect(f.state().failures.bring_in_changes).toBeUndefined();
  });

  it("stops after three failures, and says so in the history", async () => {
    let state: AutoState = { ...FRESH_STATE, on: true };
    for (let i = 0; i < 3; i += 1) state = afterFailure(state, "release", NOW);
    expect(state.failures.release).toEqual({ count: 3 });
    const f = fakes({
      facts: { releaseBehind: true },
      state: { failures: { release: { count: 2, nextAt: new Date(NOW - 1).toISOString() } } },
    });
    await autoUpdateRound({
      ...f.ports,
      steps: { ...f.ports.steps, updateRelease: () => Promise.resolve(false) },
    });
    expect(f.history.at(-1)).toMatchObject({ what: "release", result: "failed", reason: "stopped" });
  });

  it("a stopped step is not tried again, and the status names it as the one thing left", async () => {
    const stoppedState: AutoState = { on: true, failures: { relay_and_reporter: { count: 3 } } };
    const f = fakes({ facts: { relayBehind: true }, state: stoppedState });
    await autoUpdateRound(f.ports);
    expect(f.calls).toEqual([]);
    const status = statusWith({ ...settled, relayBehind: true }, stoppedState);
    expect(status.action?.kind).toBe("fix_failed_step");
  });

  it("a success clears only its own step", () => {
    const state = afterSuccess(
      { on: true, failures: { release: { count: 1 }, bring_in_changes: { count: 2 } } },
      "release",
    );
    expect(Object.keys(state.failures)).toEqual(["bring_in_changes"]);
  });
});

describe("autoUpdateRound: restarts wait for a quiet moment", () => {
  it("agents are busy: the release waits, the wait is remembered, and nothing restarts", async () => {
    const f = fakes({ facts: { releaseBehind: true }, idle: 1_000 });
    expect(await autoUpdateRound(f.ports)).toBe("waiting_for_quiet");
    expect(f.calls).not.toContain("release");
    expect(f.state().restartWaitingSince).toBe(new Date(NOW).toISOString());
    expect(f.history).toMatchObject([{ what: "release", result: "waiting", reason: "waiting_for_quiet" }]);
  });

  it("quiet again: restarts once, and forgets that it was waiting (never twice for one update)", async () => {
    const f = fakes({
      facts: { releaseBehind: false },
      state: { restartWaitingSince: new Date(NOW - 60_000).toISOString() },
    });
    expect(await autoUpdateRound(f.ports)).toBe("applied");
    expect(f.calls).toEqual(["release"]);
    expect(f.state().restartWaitingSince).toBeUndefined();
    expect(await autoUpdateRound(f.ports)).toBe("nothing");
  });

  it("an open approval holds it back even when you ask", async () => {
    const f = fakes({ facts: { releaseBehind: true }, approval: true });
    expect(await autoUpdateRound(f.ports, { restartNow: true })).toBe("waiting_for_quiet");
    expect(f.calls).not.toContain("release");
  });

  it("you ask for it now, with agents busy and no approval open: it goes ahead", async () => {
    const f = fakes({ facts: { releaseBehind: true }, idle: 100 });
    expect(await autoUpdateRound(f.ports, { restartNow: true })).toBe("applied");
  });
});

describe("mayRestart", () => {
  const base = { idleForMs: QUIET_AFTER_MS, approvalOpen: false, waitingForMs: 0, requested: false };
  it("is quiet after five minutes without activity", () => {
    expect(mayRestart(base)).toBe(true);
    expect(mayRestart({ ...base, idleForMs: QUIET_AFTER_MS - 1 })).toBe(false);
  });
  it("is quiet when nobody has done anything yet", () => {
    expect(mayRestart({ ...base, idleForMs: undefined })).toBe(true);
  });
  it("goes ahead after four hours of waiting when only reports are left, never over an approval", () => {
    const busy = { ...base, idleForMs: 1, waitingForMs: MAX_RESTART_WAIT_MS };
    expect(mayRestart(busy)).toBe(true);
    expect(mayRestart({ ...busy, approvalOpen: true })).toBe(false);
  });
});

describe("the update history", () => {
  const entry = (daysAgo: number, change: Partial<HistoryEntry> = {}): HistoryEntry => ({
    at: new Date(NOW - daysAgo * DAY).toISOString(),
    what: "release",
    computer: "Home-PC",
    result: "done",
    ...change,
  });

  it("keeps the last 30 days, newest first, failures included", () => {
    const kept = pruneHistory(
      [entry(40), entry(2), entry(1, { result: "failed", reason: "failed" }), entry(29)],
      NOW,
    );
    expect(kept.map((e) => e.at)).toEqual([entry(1).at, entry(2).at, entry(29).at]);
  });

  it("drops anything outside the fixed vocabulary, so free text cannot get in", () => {
    const rogue = { ...entry(1), what: "Bearer sk-secret" } as unknown as HistoryEntry;
    const rogueReason = { ...entry(1), reason: "token abc" } as unknown as HistoryEntry;
    expect(pruneHistory([rogue, rogueReason], NOW)).toEqual([]);
  });

  it("reads back in plain words", () => {
    expect(describeEntry(entry(1))).toBe("Updated to the new release: done.");
    expect(describeEntry(entry(1, { what: "relay_and_reporter", result: "failed", reason: "stopped" }))).toBe(
      "Put the relay and cloud reporter online: did not work. Stopped after several tries.",
    );
  });

  it("holds no key, token or account detail in any sentence it can say", () => {
    for (const what of [
      "bring_in_changes",
      "install_dependencies",
      "relay_and_reporter",
      "release",
    ] as const) {
      for (const reason of [
        "not_clean",
        "cannot_fast_forward",
        "failed",
        "stopped",
        "waiting_for_quiet",
      ] as const) {
        expect(describeEntry(entry(1, { what, reason, result: "failed" }))).not.toMatch(
          /key|token|bearer|secret|@|password|account/i,
        );
      }
    }
  });
});
