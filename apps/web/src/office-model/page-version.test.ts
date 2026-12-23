import { describe, expect, it } from "vitest";
import { isPageStale } from "./page-version.ts";

describe("isPageStale (say-when-pr-checks-unread)", () => {
  it("is stale only when the office reports a different release than the page was loaded under", () => {
    expect(isPageStale("v0.19.2", "v0.20.0")).toBe(true);
    expect(isPageStale("v0.20.0", "v0.20.0")).toBe(false);
  });

  it("never claims it before either release is known", () => {
    expect(isPageStale(undefined, "v0.20.0")).toBe(false);
    expect(isPageStale("v0.20.0", undefined)).toBe(false);
  });

  it("is never stale when running from a copy of the code", () => {
    expect(isPageStale("dev", "dev")).toBe(false);
    expect(isPageStale("dev", "v0.20.0")).toBe(false);
    expect(isPageStale("v0.20.0", "dev")).toBe(false);
  });
});
