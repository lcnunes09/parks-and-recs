import { describe, expect, it } from "vitest";
import { kindOfTitle } from "./thread-kind.ts";

describe("kindOfTitle", () => {
  it.each([
    ["Fix Safari export button", "fix"],
    ["Build the dashboard", "feat"],
    ["Add a dark mode", "feat"],
    ["Find why Sam shows Opus", "investigate"],
    ["Investigate: slow start-up", "investigate"],
    ["Debug the login loop", "investigate"],
    ["Research newsletter tools", "research"],
    ["Compare two chart libraries", "research"],
    ["Explore the data", "research"],
    ["Write a spec for refunds", "spec"],
    ["Spec the refund flow", "spec"],
    ["Plan the release", "spec"],
    ["Propose a new roster", "spec"],
    ["Document the setup", "docs"],
    ["Review the pull request", "review"],
    ["Audit the hooks", "review"],
    ["Test the export", "test"],
    ["Check the CI", "test"],
    ["Release v0.4", "release"],
    ["Design the card", "design"],
    ["UI for the board", "design"],
  ] as const)("reads %s as %s", (title, kind) => {
    expect(kindOfTitle(title)).toBe(kind);
  });

  it("ignores capitals, a colon and leading spaces", () => {
    expect(kindOfTitle("  INVESTIGATE: why")).toBe("investigate");
  });

  it("says nothing for an unknown first word or no title", () => {
    expect(kindOfTitle("Sam and the model")).toBeUndefined();
    expect(kindOfTitle("")).toBeUndefined();
    expect(kindOfTitle(undefined)).toBeUndefined();
  });

  it("does not match a verb that is not the first word", () => {
    expect(kindOfTitle("Why we should fix this")).toBeUndefined();
  });
});
