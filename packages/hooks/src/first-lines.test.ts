import { describe, expect, it } from "vitest";
import { firstLinesOf } from "./first-lines.ts";

describe("firstLinesOf (seat-threads-by-role)", () => {
  it("reads the role and the feature from the two labelled lines", () => {
    expect(firstLinesOf("Role: Reviewer\nFeature: seat-threads\n\nPlease look at the new board.")).toEqual({
      role: "reviewer",
      feature: "seat-threads",
    });
  });

  it("matches the labels and the role whatever the capitals or spacing", () => {
    expect(firstLinesOf("  role :  QA   Tester \n feature: show-questions")).toEqual({
      role: "qa tester",
      feature: "show-questions",
    });
  });

  it("takes the lines in either order", () => {
    expect(firstLinesOf("Feature: typo\nRole: Quick fix\nrest")).toEqual({
      role: "quick fix",
      feature: "typo",
    });
  });

  it("sends nothing for Feature: none", () => {
    expect(firstLinesOf("Role: Generalist\nFeature: none\nrest")).toEqual({ role: "generalist" });
  });

  it("ignores a role that is not one of the eight, and a feature that is not a topic name", () => {
    expect(firstLinesOf("Role: Janitor\nFeature: Has Spaces!")).toEqual({});
    expect(firstLinesOf("Role: Builder: extra words\nFeature: a/b")).toEqual({});
  });

  it("reads only the start of the message, never the same words later on", () => {
    expect(firstLinesOf("Please fix this.\nRole: Builder\nFeature: x")).toEqual({});
    expect(firstLinesOf("\n\nRole: Builder\nFeature: x")).toEqual({ role: "builder", feature: "x" });
    expect(firstLinesOf("Hello\n\n\nRole: Builder")).toEqual({});
  });

  it("returns nothing for a message with no lines or no text", () => {
    expect(firstLinesOf(undefined)).toEqual({});
    expect(firstLinesOf("")).toEqual({});
  });

  it("never returns any text beyond the two matched values", () => {
    const found = firstLinesOf("Role: Builder\nFeature: x\nMy password is hunter2 and the key is sk-abc");
    expect(JSON.stringify(found)).not.toContain("hunter2");
    expect(Object.keys(found).sort()).toEqual(["feature", "role"]);
  });
});
