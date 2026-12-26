import { describe, expect, it } from "vitest";
import { chipState, DEFAULT_LOCAL_FUN, parseLocalFun, type Probe } from "./settings.ts";

describe("parseLocalFun", () => {
  it("is off, in back-up mode, with free-time choices off when nothing is stored", () => {
    expect(parseLocalFun(undefined)).toEqual({
      on: false,
      mode: "backup",
      choices: false,
      countRequests: false,
    });
    expect(DEFAULT_LOCAL_FUN).toEqual({
      on: false,
      mode: "backup",
      choices: false,
      countRequests: false,
    });
  });

  it("reads a stored choice", () => {
    expect(parseLocalFun({ on: true, mode: "replace", choices: true })).toEqual({
      on: true,
      mode: "replace",
      choices: true,
      countRequests: false,
    });
  });

  it("counting requests is off by default, and only stays on while free-time choices are on", () => {
    const on = { on: true, mode: "backup", choices: true, countRequests: true };
    expect(parseLocalFun(on).countRequests).toBe(true);
    expect(parseLocalFun({ ...on, choices: false }).countRequests).toBe(false);
    expect(parseLocalFun({ ...on, on: false }).countRequests).toBe(false);
    expect(parseLocalFun({ ...on, countRequests: "yes" }).countRequests).toBe(false);
  });

  it("ignores anything it does not know and falls back to the safe value", () => {
    expect(parseLocalFun({ on: "yes", mode: "everything", choices: 1, extra: 1 })).toEqual(DEFAULT_LOCAL_FUN);
    expect(parseLocalFun("junk")).toEqual(DEFAULT_LOCAL_FUN);
  });

  it("free-time choices cannot be on while Local fun is off", () => {
    expect(parseLocalFun({ on: false, mode: "backup", choices: true }).choices).toBe(false);
  });
});

describe("chipState with trouble", () => {
  it("says Not available when the service answers but was too slow or gave nothing usable", () => {
    const ready: Probe = { state: "ready" };
    expect(chipState({ on: true, probe: ready, writing: false, trouble: "slow" })).toBe("unavailable");
    expect(chipState({ on: true, probe: ready, writing: true, trouble: "unusable" })).toBe("unavailable");
    expect(chipState({ on: false, probe: ready, writing: false, trouble: "slow" })).toBe("off");
  });
});

describe("chipState", () => {
  const ready: Probe = { state: "ready" };
  it("is Off when the switch is off, whatever the probe says", () => {
    expect(chipState({ on: false, probe: ready, writing: true })).toBe("off");
  });
  it("is Ready, and Writing while a line is being written", () => {
    expect(chipState({ on: true, probe: ready, writing: false })).toBe("ready");
    expect(chipState({ on: true, probe: ready, writing: true })).toBe("writing");
  });
  it("is Not available when the service is down, the model is missing, the address is refused or nothing was checked", () => {
    for (const probe of [
      { state: "down" },
      { state: "model_missing", model: "m" },
      { state: "refused" },
      undefined,
    ] as const) {
      expect(chipState({ on: true, probe, writing: false })).toBe("unavailable");
    }
  });
});
