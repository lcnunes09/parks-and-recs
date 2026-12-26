import { describe, expect, it } from "vitest";
import { chipWords, notAvailableWords, parseLocalFunView, type LocalFunView } from "./local-fun.ts";

const VIEW: LocalFunView = {
  on: true,
  mode: "backup",
  choices: false,
  countRequests: false,
  chip: "ready",
  today: 37,
  cap: 300,
  model: "qwen3:14b",
  checkedAt: 1_000,
};

describe("reading Local fun from the office", () => {
  it("keeps a good view and drops anything with the wrong shape", () => {
    expect(parseLocalFunView(VIEW)).toEqual(VIEW);
    expect(parseLocalFunView({ ...VIEW, chip: "red" })).toBeUndefined();
    expect(parseLocalFunView({ ...VIEW, mode: "everything" })).toBeUndefined();
    expect(parseLocalFunView({ ...VIEW, today: "many" })).toBeUndefined();
    expect(parseLocalFunView(undefined)).toBeUndefined();
    expect(parseLocalFunView("x")).toBeUndefined();
  });

  it("treats the model name and reason as plain text of a sane length, never markup or a path", () => {
    expect(parseLocalFunView({ ...VIEW, model: "x".repeat(200) })).toBeUndefined();
    expect(parseLocalFunView({ ...VIEW, chip: "unavailable", reason: "down" })?.reason).toBe("down");
    expect(parseLocalFunView({ ...VIEW, chip: "unavailable", reason: "rm -rf" })?.reason).toBeUndefined();
  });

  it("works without the check time (nothing has been checked yet)", () => {
    const { checkedAt: _unused, ...rest } = VIEW;
    expect(parseLocalFunView(rest)).toEqual(rest);
  });
});

describe("the words for Local fun", () => {
  it("names each chip state with one word", () => {
    expect(chipWords("off")).toBe("Off");
    expect(chipWords("ready")).toBe("Ready");
    expect(chipWords("writing")).toBe("Writing");
    expect(chipWords("unavailable")).toBe("Not available");
  });

  it("gives one reason and one next step for each way it can be not available", () => {
    expect(notAvailableWords("down", "qwen3:14b")).toEqual({
      reason: "The service is not running.",
      step: "Start it with the setup guide, then press Check.",
    });
    expect(notAvailableWords("model_missing", "qwen3:14b")).toEqual({
      reason: "The model qwen3:14b is not downloaded yet.",
      step: "Download it with the command in the setup guide, then press Check.",
    });
    expect(notAvailableWords("refused", "qwen3:14b")).toEqual({
      reason: "It is not on this computer.",
      step: "Set the address back to this computer. Nothing was sent.",
    });
  });

  it("has its own reason and next step for too slow and for answers that were no use", () => {
    expect(notAvailableWords("slow", "qwen3:14b")).toEqual({
      reason: "It is too slow right now.",
      step: "Wait a few minutes or pick a smaller model, then press Check. The speed test in the setup guide shows how fast it is.",
    });
    expect(notAvailableWords("unusable", "qwen3:14b")).toEqual({
      reason: "Its answers were not usable.",
      step: "Press Check to try again. If it keeps happening, pick another model in the setup guide.",
    });
  });

  it("reads the two new reasons from the office, and drops a reason it does not know", () => {
    const base = {
      on: true,
      mode: "backup",
      choices: false,
      countRequests: false,
      chip: "unavailable",
      today: 0,
      cap: 5,
      model: "m",
    };
    expect(parseLocalFunView({ ...base, reason: "slow" })?.reason).toBe("slow");
    expect(parseLocalFunView({ ...base, reason: "unusable" })?.reason).toBe("unusable");
    expect(parseLocalFunView({ ...base, reason: "sad" })?.reason).toBeUndefined();
  });

  it("says the service is not running when the reason is not known yet", () => {
    expect(notAvailableWords(undefined, "m").reason).toBe("The service is not running.");
  });
});
