import { describe, expect, it } from "vitest";
import { MemoryLocalCalls, SqliteLocalCalls } from "./local-calls.ts";

describe.each([
  ["memory", () => new MemoryLocalCalls()],
  ["sqlite", () => SqliteLocalCalls.open(":memory:")],
])("%s local call count", (_name, make) => {
  it("counts calls per day and touches nothing else", () => {
    const calls = make();
    calls.record("2026-12-26", "banter");
    calls.record("2026-12-26", "reflection");
    calls.record("2026-12-27", "banter");
    expect(calls.countOn("2026-12-26")).toBe(2);
    expect(calls.countOn("2026-12-27")).toBe(1);
    expect(calls.countOn("2026-12-28")).toBe(0);
  });
});
