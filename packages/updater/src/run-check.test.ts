import { describe, expect, it, vi } from "vitest";
import { FRESH_STATE, type AutoState } from "./auto-update.ts";
import { autoUpdateMessage, runCheck, type CheckPorts } from "./run-check.ts";
import type { UpdateFacts, UpdateStatus } from "./update-status.ts";

const settled: UpdateFacts = {
  checkedAt: "2026-12-08T10:00:00.000Z",
  checkFailed: false,
  updating: false,
  autoOn: false,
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

function ports(options: {
  state?: Partial<AutoState>;
  before?: Partial<UpdateFacts>;
  after?: Partial<UpdateFacts>;
}) {
  const written: UpdateStatus[] = [];
  const round = vi.fn(() => Promise.resolve("applied" as const));
  let gathers = 0;
  const p: CheckPorts = {
    facts: {
      gather: () => {
        gathers += 1;
        return Promise.resolve({ ...settled, ...options.before, ...(gathers > 1 ? options.after : {}) });
      },
    },
    state: { read: () => Promise.resolve({ ...FRESH_STATE, ...options.state }) },
    status: {
      write: (status) => {
        written.push(status);
        return Promise.resolve();
      },
    },
    round,
  };
  return { p, written, round };
}

describe("runCheck", () => {
  it("auto off: writes the status and changes nothing, even with changes waiting", async () => {
    const { p, written, round } = ports({ before: { codeBehind: 3 } });
    const status = await runCheck(p);
    expect(round).not.toHaveBeenCalled();
    expect(written).toHaveLength(1);
    expect(status.state).toBe("needs_you");
    expect(status.action?.kind).toBe("update_now");
  });

  it("auto on, nothing waiting: writes the status and does not run a round", async () => {
    const { p, written, round } = ports({ state: { on: true } });
    expect((await runCheck(p)).state).toBe("up_to_date");
    expect(round).not.toHaveBeenCalled();
    expect(written).toHaveLength(1);
  });

  it("auto on, something waiting: shows 'updating' while it runs, then the real result", async () => {
    const { p, written, round } = ports({
      state: { on: true },
      before: { codeBehind: 2 },
      after: { codeBehind: 0 },
    });
    const status = await runCheck(p);
    expect(round).toHaveBeenCalledWith({ restartNow: false });
    expect(written.map((s) => s.state)).toEqual(["will_handle", "updating", "up_to_date"]);
    expect(status.state).toBe("up_to_date");
  });

  it("passes on a request to restart now", async () => {
    const { p, round } = ports({ state: { on: true }, before: { releaseBehind: true } });
    await runCheck(p, { restartNow: true });
    expect(round).toHaveBeenCalledWith({ restartNow: true });
  });

  it("a restart that is still waiting counts as something waiting", async () => {
    const { p, round } = ports({ state: { on: true, restartWaitingSince: "2026-12-08T09:00:00.000Z" } });
    await runCheck(p);
    expect(round).toHaveBeenCalled();
  });

  it("a check that could not run writes 'cannot check' and applies nothing", async () => {
    const { p, written, round } = ports({
      state: { on: true },
      before: { checkFailed: true, codeBehind: 3 },
    });
    expect((await runCheck(p)).state).toBe("cannot_check");
    expect(round).not.toHaveBeenCalled();
    expect(written).toHaveLength(1);
  });
});

describe("autoUpdateMessage", () => {
  it("on: says what it will do by itself and what it never will", () => {
    const text = autoUpdateMessage(true);
    expect(text).toContain("will:");
    expect(text).toContain("never: publish a release");
    expect(text).toContain("approval");
  });

  it("off: says it only reports", () => {
    expect(autoUpdateMessage(false)).toContain("changes nothing by itself");
  });
});
