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

describe("the project name (report-project-name-for-every-thread)", () => {
  const wrap = (middle: string): string =>
    `Background text.\nMore text.\n  ${middle.replace(/\n/g, "\n  ")}\nTail text.`;

  it("reads the third line at the start of a message", () => {
    expect(firstLinesOf("Role: Builder\nFeature: export\nProject: Next game\n\nPlease go.")).toEqual({
      role: "builder",
      feature: "export",
      project: "Next game",
    });
  });

  it("reads the three lines deep inside other text, in any position of the group", () => {
    const expected = { role: "builder", feature: "export", project: "Next game" };
    expect(firstLinesOf(wrap("Role: Builder\nFeature: export\nProject: Next game"))).toEqual(expected);
    expect(firstLinesOf(wrap("Project: Next game\nRole: Builder\nFeature: export"))).toEqual(expected);
    expect(firstLinesOf(wrap("Role: Builder\nProject: Next game\nFeature: export"))).toEqual(expected);
  });

  it("ignores a lone Project line, at the start or anywhere", () => {
    expect(firstLinesOf("Project: Next game\nPlease go.")).toEqual({});
    expect(firstLinesOf(wrap("Project: Next game"))).toEqual({});
  });

  it("ignores a Project line next to a single other line away from the start", () => {
    expect(firstLinesOf(wrap("Role: Builder\nProject: Next game"))).toEqual({});
  });

  it("drops a bad name and keeps the role and the feature", () => {
    for (const bad of ["<b>Next</b>", "[link](http://x)", "a".repeat(41), "unknown", "-start", "x\u0001y"]) {
      expect(firstLinesOf(`Role: Builder\nFeature: export\nProject: ${bad}`)).toEqual({
        role: "builder",
        feature: "export",
      });
    }
  });

  it("uses the first valid group, and the first valid name inside it", () => {
    const text = `${wrap("Role: Janitor\nFeature: x\nProject: Skipped")}\n${wrap("Role: Reviewer\nFeature: y\nProject: First one\nProject: Second")}\n${wrap("Role: Builder\nFeature: z\nProject: Later")}`;
    expect(firstLinesOf(text)).toEqual({ role: "reviewer", feature: "y", project: "First one" });
  });

  describe("the title tag fallback", () => {
    it("reads a name in square brackets at the end of the title line when no Project line exists", () => {
      expect(firstLinesOf('Thread title: "Spec writer: Plan export [Next game]"')).toEqual({
        role: "spec writer",
        project: "Next game",
      });
    });

    it("lets the lines win over the brackets", () => {
      const text = `${wrap("Role: Builder\nFeature: export\nProject: Next game")}\nThread title: "Builder: Fix [Other]"`;
      expect(firstLinesOf(text).project).toBe("Next game");
    });

    it("reads brackets next to escaped quotes and drops a bad name", () => {
      expect(firstLinesOf("Thread title: &quot;Builder: Fix &quot;x&quot; [Next game]&quot;").project).toBe(
        "Next game",
      );
      expect(firstLinesOf('Thread title: "Builder: Fix [<b>]"').project).toBeUndefined();
      expect(firstLinesOf('Thread title: "Builder: Fix [a] it"').project).toBeUndefined();
    });

    it("reads only the end of the title and no other text", () => {
      expect(firstLinesOf('Thread title: "Builder: [Early] Fix export"').project).toBeUndefined();
      expect(firstLinesOf('Thread title: "Builder: Fix export"').project).toBeUndefined();
    });
  });

  it("sends only the role, the feature and the project name from a long message", () => {
    const text = `${"Background line with a secret hunter2\n".repeat(500)}${wrap("Role: Builder\nFeature: x\nProject: Next game")}\nThread title: "Builder: Fix [Other]"\nMy password is hunter2`;
    const found = firstLinesOf(text);
    expect(JSON.stringify(found)).not.toContain("hunter2");
    expect(Object.keys(found).sort()).toEqual(["feature", "project", "role"]);
  });
});

describe("threadTitleOf (read-cloud-thread-titles-from-app)", () => {
  it("reads a bare title line that stands among the role and feature lines, with no wrapper", () => {
    const message = 'Role: Builder\nFeature: fix-it\nThread title: "Builder: Fix the export"\nPlease start.';
    expect(threadTitleOf(message)).toBe("Builder: Fix the export");
  });

  it("reads an indented bare title line anywhere in the first message", () => {
    expect(threadTitleOf('Some intro\n  Thread title: "Reviewer: Check PR"\n')).toBe("Reviewer: Check PR");
  });

  it("gives nothing for a missing, empty or over-long title", () => {
    expect(threadTitleOf("Role: Builder\nFeature: none")).toBeUndefined();
    expect(threadTitleOf('Thread title: ""')).toBeUndefined();
    expect(threadTitleOf(`Thread title: "${"x".repeat(81)}"`)).toBeUndefined();
  });
});

describe("the agent line (shared-agent-library)", () => {
  const wrap = (middle: string): string =>
    `Background text.\nMore text.\n  ${middle.replace(/\n/g, "\n  ")}\nTail text.`;

  it("reads the name and the version beside the other lines, in any position of the group", () => {
    const expected = {
      role: "builder",
      feature: "export",
      project: "Next game",
      agent: "iOS builder",
      agentVersion: 3,
    };
    const lines = "Role: Builder\nFeature: export\nProject: Next game\nAgent: iOS builder@3";
    expect(firstLinesOf(lines)).toEqual(expected);
    expect(firstLinesOf(wrap(lines))).toEqual(expected);
    expect(
      firstLinesOf(wrap("Agent: iOS builder@3\nRole: Builder\nFeature: export\nProject: Next game")),
    ).toEqual(expected);
  });

  it("reads a slug and spaces around the at sign", () => {
    const found = firstLinesOf("Role: Builder\nFeature: none\nAgent:  ios-builder @ 12 ");
    expect(found).toMatchObject({ agent: "ios-builder", agentVersion: 12 });
  });

  it.each([
    "Agent: iOS builder@x",
    "Agent: iOS builder@",
    "Agent: iOS builder",
    "Agent: iOS builder@0",
    "Agent: iOS builder@1000001",
    "Agent: iOS builder@-3",
    "Agent: iOS builder@3.5",
    "Agent: <b>x</b>@3",
    "Agent: a|b@3",
    "Agent: @3",
    `Agent: ${"n".repeat(41)}@3`,
  ])("drops an unsafe or unreadable agent line alone (%s) and keeps the role", (agentLine) => {
    expect(firstLinesOf(`Role: Builder\nFeature: export\n${agentLine}`)).toEqual({
      role: "builder",
      feature: "export",
    });
  });

  it("ignores a lone Agent line, and one whose role did not match", () => {
    expect(firstLinesOf("Agent: iOS builder@3\nPlease go.")).toEqual({});
    expect(firstLinesOf("Role: Wizard\nFeature: export\nAgent: iOS builder@3").agent).toBeUndefined();
  });

  it("sends only the name and the version, nothing else from the line", () => {
    const found = firstLinesOf("Role: Builder\nFeature: export\nAgent: iOS builder@3");
    expect(Object.keys(found).sort()).toEqual(["agent", "agentVersion", "feature", "role"]);
  });

  it("still reads the Agent line when the Thread title line sits between the labelled lines", () => {
    const expected = {
      role: "builder",
      feature: "export",
      project: "Next game",
      agent: "iOS builder",
      agentVersion: 3,
    };
    const body =
      'Role: Builder\nFeature: export\nProject: Next game\nThread title: "Builder: Fix export"\nAgent: iOS builder@3';
    expect(firstLinesOf(body)).toEqual(expected);
    expect(firstLinesOf(wrap(body))).toEqual(expected);
  });

  it("lets the first Agent line decide: a later readable one does not replace an unreadable first", () => {
    const base = "Role: Builder\nFeature: export\n";
    expect(firstLinesOf(`${base}Agent: iOS builder@3\nAgent: Other@9`)).toMatchObject({
      agent: "iOS builder",
      agentVersion: 3,
    });
    expect(firstLinesOf(`${base}Agent: broken\nAgent: Other@9`)).toEqual({
      role: "builder",
      feature: "export",
    });
  });
});
