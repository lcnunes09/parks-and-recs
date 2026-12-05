import { describe, expect, it } from "vitest";
import { bearerKey, keyMatches } from "./keys.ts";

const KEY = "k".repeat(43);

describe("keyMatches", () => {
  it("accepts the right key", async () => {
    expect(await keyMatches(KEY, KEY)).toBe(true);
  });

  it.each(["", "k", `${KEY}x`, "x".repeat(43)])("Wrong key: refuses %j", async (given) => {
    expect(await keyMatches(given, KEY)).toBe(false);
  });

  it("refuses everything when no key is set up, so a relay without keys is closed (fail closed)", async () => {
    expect(await keyMatches("", "")).toBe(false);
    expect(await keyMatches(KEY, "")).toBe(false);
  });
});

describe("bearerKey", () => {
  it("reads the key from an Authorization: Bearer header, and nothing else", () => {
    expect(bearerKey(`Bearer ${KEY}`)).toBe(KEY);
    expect(bearerKey(null)).toBe("");
    expect(bearerKey(`Basic ${KEY}`)).toBe("");
  });
});
