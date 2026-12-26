import type { LocalFunSettings, Probe } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { LocalFun } from "./local-fun.ts";
import { MemoryLocalCalls } from "./local-calls.ts";
import { MemoryLocalSettings } from "./local-settings.ts";

const NOW = new Date(2026, 11, 26, 10, 0).getTime();

function make(
  options: { probe?: Probe; cap?: number; settings?: LocalFunSettings; clock?: () => number } = {},
) {
  const settings = new MemoryLocalSettings();
  if (options.settings !== undefined) settings.write(options.settings);
  let probe: Probe | undefined = options.probe;
  const changed = vi.fn();
  const check = vi.fn(() => {
    probe = options.probe ?? { state: "ready" };
    return Promise.resolve(probe);
  });
  const calls = new MemoryLocalCalls();
  const local = new LocalFun({
    settings,
    health: {
      current: () => probe,
      check,
      refreshIfStale: () => Promise.resolve(),
      checkedAt: () => (probe === undefined ? undefined : NOW - 60_000),
    },
    model: "qwen3:14b",
    calls,
    dailyCap: options.cap ?? 3,
    now: options.clock ?? (() => NOW),
    changed,
  });
  return { local, settings, calls, changed, check };
}
const ON: LocalFunSettings = { on: true, mode: "backup", choices: false, countRequests: false };

describe("LocalFun", () => {
  it("does not look again when Check is pressed twice within a couple of seconds", async () => {
    const { local, check } = make({ settings: ON });
    await local.check();
    await local.check();
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("names the model and the time of the last check, for the card's facts line", async () => {
    const { local } = make();
    expect(local.view()).toMatchObject({ model: "qwen3:14b" });
    expect(local.view().checkedAt).toBeUndefined(); // nothing has been checked yet
    await local.change({ on: true });
    expect(local.view().checkedAt).toBe(NOW - 60_000);
  });

  it("is off by default, and says so", () => {
    const { local } = make();
    expect(local.view()).toMatchObject({ chip: "off", on: false, mode: "backup", choices: false, today: 0 });
    expect(local.available()).toBe(false);
  });

  it("turning it on checks the service at once and tells the windows", async () => {
    const { local, check, changed, settings } = make();
    await local.change({ on: true });
    expect(settings.read().on).toBe(true);
    expect(check).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalled();
    expect(local.view().chip).toBe("ready");
  });

  it("turning it off needs no check and turns free-time choices off too", async () => {
    const { local, check } = make({
      settings: { on: true, mode: "replace", choices: true, countRequests: false },
      probe: { state: "ready" },
    });
    await local.change({ on: false });
    expect(local.view()).toMatchObject({ chip: "off", on: false, choices: false, mode: "replace" });
    expect(check).not.toHaveBeenCalled();
  });

  it("free-time choices cannot be turned on while Local fun is off", async () => {
    const { local } = make();
    await local.change({ choices: true });
    expect(local.view().choices).toBe(false);
  });

  it("reads the stored switches once, not on every look (office life asks every second)", () => {
    const read = vi.fn(() => ({ on: true, mode: "backup" as const, choices: false, countRequests: false }));
    const local = new LocalFun({
      settings: { read, write: () => undefined },
      health: {
        current: () => undefined,
        check: () => Promise.resolve({ state: "down" }),
        refreshIfStale: () => Promise.resolve(),
        checkedAt: () => undefined,
      },
      calls: new MemoryLocalCalls(),
      dailyCap: 1,
      model: "m",
      now: () => NOW,
      changed: () => undefined,
    });
    for (let i = 0; i < 100; i += 1) local.settings();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("is available only when on, the service answers, under the daily cap and not busy", async () => {
    const { local, calls } = make({ settings: ON, probe: { state: "ready" }, cap: 2 });
    expect(local.available()).toBe(true);
    const run = local.run(() => {
      expect(local.available()).toBe(false);
      expect(local.view().chip).toBe("writing");
      return Promise.resolve("done");
    });
    await run;
    expect(calls.countOn("2026-12-26")).toBe(1);
    await local.run(() => Promise.resolve(1));
    expect(local.available()).toBe(false);
    expect(local.view().today).toBe(2);
  });

  it("is not available when the service is down, and the chip says so", () => {
    const { local } = make({ settings: ON, probe: { state: "down" } });
    expect(local.available()).toBe(false);
    expect(local.view().chip).toBe("unavailable");
  });

  it("a failed call is not counted and frees the slot", async () => {
    const { local, calls } = make({ settings: ON, probe: { state: "ready" } });
    await expect(local.run(() => Promise.reject(new Error("x")))).rejects.toThrow();
    expect(calls.countOn("2026-12-26")).toBe(0);
    expect(local.available()).toBe(true);
  });

  it("a call that runs out of time says too slow, and the office leaves it alone for a while", async () => {
    let now = NOW;
    const { local } = make({ settings: ON, probe: { state: "ready" }, clock: () => now });
    const timeout = new DOMException("The operation timed out.", "TimeoutError");
    await expect(local.run(() => Promise.reject(timeout))).rejects.toBe(timeout);
    expect(local.view()).toMatchObject({ chip: "unavailable", reason: "slow" });
    expect(local.available()).toBe(false);
    now += 5 * 60_000 + 1;
    expect(local.available()).toBe(true);
  });

  it("an answer that was no use says answers not usable; a good answer clears it", async () => {
    const { local } = make({ settings: ON, probe: { state: "ready" }, cap: 9 });
    const nothing = (): Promise<string | undefined> => Promise.resolve(undefined);
    await local.run(nothing, (answer) => answer !== undefined);
    expect(local.view()).toMatchObject({ chip: "unavailable", reason: "unusable" });
    expect(local.available()).toBe(false);
    await local.check();
    expect(local.view().chip).toBe("ready");
    const fine = (): Promise<string | undefined> => Promise.resolve("fine");
    await local.run(fine, (answer) => answer !== undefined);
    expect(local.view().chip).toBe("ready");
  });

  it("an ordinary failure, such as the service going down, is the check's business, not a reason of its own", async () => {
    const { local } = make({ settings: ON, probe: { state: "ready" } });
    await expect(local.run(() => Promise.reject(new Error("refused")))).rejects.toThrow();
    expect(local.view()).toMatchObject({ chip: "ready" });
    expect(local.view().reason).toBeUndefined();
  });

  it("a check pressed by the owner asks the service and reports", async () => {
    const { local } = make({ settings: ON, probe: { state: "model_missing", model: "m" } });
    expect(await local.check()).toEqual({ state: "model_missing", model: "m" });
  });
});
