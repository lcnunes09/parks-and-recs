import { afterEach, describe, expect, it, vi } from "vitest";
import { SPLIT_KEY, clearSplit, readSplit, saveSplit } from "./split-storage.ts";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("split-storage: the split is remembered on this computer as a percentage", () => {
  it("saves and restores a percentage", () => {
    saveSplit(0.7);
    expect(localStorage.getItem(SPLIT_KEY)).toBe("70");
    expect(readSplit()).toBeCloseTo(0.7, 5);
  });

  it("returns nothing when nothing is saved", () => {
    expect(readSplit()).toBeUndefined();
  });

  it.each(["abc", "", "NaN", "Infinity", "3", "400", "9", "-5", "{}", "70%"])(
    "ignores a damaged value (%j)",
    (bad) => {
      localStorage.setItem(SPLIT_KEY, bad);
      expect(readSplit()).toBeUndefined();
    },
  );

  it("accepts the edges of the allowed range", () => {
    localStorage.setItem(SPLIT_KEY, "10");
    expect(readSplit()).toBeCloseTo(0.1, 5);
    localStorage.setItem(SPLIT_KEY, "90");
    expect(readSplit()).toBeCloseTo(0.9, 5);
  });

  it("does not save a share outside the allowed range", () => {
    saveSplit(0.03);
    saveSplit(4);
    expect(localStorage.getItem(SPLIT_KEY)).toBeNull();
  });

  it("clears the saved value on reset", () => {
    saveSplit(0.7);
    clearSplit();
    expect(readSplit()).toBeUndefined();
  });

  it("never throws when storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readSplit()).toBeUndefined();
    expect(() => {
      saveSplit(0.7);
      clearSplit();
    }).not.toThrow();
  });
});
