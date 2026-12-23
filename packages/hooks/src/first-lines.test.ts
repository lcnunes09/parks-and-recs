import { describe, expect, it } from "vitest";
import { firstLinesOf, threadTitleOf } from "./first-lines.ts";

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

  it("reads a lone labelled line only at the start of the message", () => {
    expect(firstLinesOf("Please fix this.\nRole: Builder\nPlease go on.")).toEqual({});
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

  describe("in a wrapped first message (find-thread-role-reliably)", () => {
    const wrapper = `@"/tmp/image.png" <session-context nonce="x">\nBackground about the project.\n${"filler line\n".repeat(2000)}Thread title: "Builder: Fix export"\n</session-context>\n<wake>\n`;
    const note = (body: string) => `${wrapper}<relay>\n  <note>\n${body}\n  </note>\n</relay>`;

    it("finds an indented pair deep inside a long message", () => {
      const found = firstLinesOf(
        note("      Role: Reviewer\n      Feature: thread-role-detection\n\n      Rule from the owner."),
      );
      expect(found).toEqual({ role: "reviewer", feature: "thread-role-detection" });
    });

    it("finds the pair in either order, behind quote marks or list dashes", () => {
      expect(firstLinesOf(note("> Feature: typo\n> Role: Quick fix"))).toEqual({
        role: "quick fix",
        feature: "typo",
      });
      expect(firstLinesOf(note("- Role: QA tester\n- Feature: none"))).toEqual({ role: "qa tester" });
    });

    it("ignores a lone labelled line that is not at the very start", () => {
      expect(firstLinesOf("Some text\nRole: Builder\nmore text, no feature")).toEqual({});
      expect(firstLinesOf(note("Role: Builder\nPlease do the thing"))).toEqual({ role: "builder" });
    });

    it("skips a pair whose role is not on the list and uses the next valid pair", () => {
      const found = firstLinesOf(note("Role: Janitor\nFeature: a\n\nRole: Reviewer\nFeature: b"));
      expect(found).toEqual({ role: "reviewer", feature: "b" });
    });

    it("reads the role from the title line when there are no labelled lines", () => {
      expect(
        firstLinesOf(`<session-context>\nThread title: "Spec writer: Plan the export"\n</session-context>`),
      ).toEqual({
        role: "spec writer",
      });
    });

    it("reads a title whose quotes are escaped, and ignores a title with no role tag", () => {
      expect(firstLinesOf("Thread title: &quot;UX designer: Look&quot;")).toEqual({ role: "ux designer" });
      expect(firstLinesOf('Thread title: "Fix the export"')).toEqual({});
      expect(firstLinesOf('Thread title: "Janitor: Fix"')).toEqual({});
    });

    it("reads every spelling of the quick fix tag from the title line, as the one table key", () => {
      for (const title of [
        "Quick fix: Broken cover image on game card",
        "Quick-fix: Broken cover image",
        "Quickfix: Broken cover image",
        "QUICK FIX: Broken cover image",
      ])
        expect(firstLinesOf(`<session-context>\nThread title: "${title}"\n</session-context>`)).toEqual({
          role: "quick fix",
        });
    });

    it("reads a quick fix named by a Role line in any spelling", () => {
      expect(firstLinesOf("Role: Quick-fix\nFeature: cover-image")).toEqual({
        role: "quick fix",
        feature: "cover-image",
      });
      expect(firstLinesOf("Role: quickfix\nFeature: none")).toEqual({ role: "quick fix" });
    });

    it("prefers the labelled lines to the title", () => {
      expect(firstLinesOf(note("Role: Reviewer\nFeature: x"))).toEqual({ role: "reviewer", feature: "x" });
    });

    it("stops looking after 64,000 characters", () => {
      const far = `${"x\n".repeat(33_000)}Role: Builder\nFeature: late`;
      expect(firstLinesOf(far)).toEqual({});
    });

    it("sends only the matched values from a long message", () => {
      const found = firstLinesOf(note("Role: Builder\nFeature: x\nMy password is hunter2"));
      expect(JSON.stringify(found)).not.toContain("hunter2");
      expect(JSON.stringify(found)).not.toContain("Background");
      expect(Object.keys(found).sort()).toEqual(["feature", "role"]);
    });
  });
});

describe("threadTitleOf (read-cloud-thread-titles-from-app)", () => {
  it("reads a bare title line that stands among the role and feature lines, with no wrapper", () => {
    const message = 'Role: Builder\nFeature: fix-it\nThread title: "Builder: Fix the export"\nPlease start.';
    expect(threadTitleOf(message)).toBe("Builder: Fix the export");
  });

  it("reads a bare title line anywhere in the first message", () => {
    expect(threadTitleOf('Some intro\n  Thread title: "Reviewer: Check PR"\n')).toBe("Reviewer: Check PR");
  });

  it("gives nothing for a missing, empty or over-long title", () => {
    expect(threadTitleOf("Role: Builder\nFeature: none")).toBeUndefined();
    expect(threadTitleOf('Thread title: ""')).toBeUndefined();
    expect(threadTitleOf(`Thread title: "${"x".repeat(81)}"`)).toBeUndefined();
  });
});
