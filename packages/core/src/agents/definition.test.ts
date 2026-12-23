import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AGENT_SLUG,
  checkLine,
  checkModel,
  checkTools,
  LIBRARY_LIMITS,
  parseDefinition,
  REFUSAL,
} from "./definition.ts";
import { STANDING_RULES } from "../guide/rules.ts";

const folder = new URL("../../../../team/agents/", import.meta.url);
const shippedFiles = readdirSync(folder).filter((name) => name.endsWith(".md"));
const read = (name: string): string => readFileSync(new URL(name, folder), "utf8");

const good = `---
name: iOS builder
short: Builds iPhone apps.
description: Builds and tests iPhone apps with the project's own spec rules.
tools: Read, Grep, Edit, Bash
model: claude-sonnet-5-5
version: 3
---

## Role
You are the iOS builder.

## Mission
Ship small, tested changes.

## Core directives
Test first.

## Workflow
Follow the project's spec framework.
`;

describe("parseDefinition", () => {
  it("reads the front matter and keeps the rules as typed", () => {
    const result = parseDefinition(good, "ios-builder");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.definition).toMatchObject({
      slug: "ios-builder",
      name: "iOS builder",
      short: "Builds iPhone apps.",
      model: "claude-sonnet-5-5",
      tools: ["Read", "Grep", "Edit", "Bash"],
      version: 1 + 2,
    });
    expect(result.definition.rules).toContain("## Core directives");
  });

  it("finds the four rule parts when the headings are present", () => {
    const result = parseDefinition(good, "ios-builder");
    if (!result.ok) throw new Error("should parse");
    expect(result.definition.parts).toEqual({
      Role: "You are the iOS builder.",
      Mission: "Ship small, tested changes.",
      "Core directives": "Test first.",
      Workflow: "Follow the project's spec framework.",
    });
  });

  it("defaults the version to 1 when the file has none", () => {
    const result = parseDefinition(good.replace("version: 3\n", ""), "x");
    expect(result.ok && result.definition.version).toBe(1);
  });

  it("refuses a short line over the limit with fixed words and never echoes the text", () => {
    const long = "y".repeat(LIBRARY_LIMITS.short + 1);
    const result = parseDefinition(good.replace("Builds iPhone apps.", long), "x");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]).toEqual({ field: "short", reason: "Too long. 90 characters at most." });
    expect(JSON.stringify(result)).not.toContain("yyyy");
  });

  it("refuses a name over 40 characters with fixed words", () => {
    const result = parseDefinition(good.replace("name: iOS builder", `name: ${"n".repeat(41)}`), "x");
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.errors[0]).toEqual({ field: "name", reason: "Too long. 40 characters at most." });
  });

  it("refuses a file over 16 KB before reading it", () => {
    const result = parseDefinition(good + "a ".repeat(LIBRARY_LIMITS.fileBytes), "x");
    expect(result).toEqual({ ok: false, errors: [{ field: "", reason: "The file is too large." }] });
  });

  it("strips zero-width and direction-changing characters from the rules", () => {
    const result = parseDefinition(good.replace("Test first.", "Test\u200b\u202e first."), "x");
    expect(result.ok && /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/.test(result.definition.rules)).toBe(
      false,
    );
  });

  it("refuses an unknown tool and a version above the limit", () => {
    expect(parseDefinition(good.replace("Read, Grep", "Read, Hack"), "x").ok).toBe(false);
    expect(parseDefinition(good.replace("version: 3", "version: 99999999"), "x").ok).toBe(false);
  });

  it("refuses rules that look like a secret, hold script markup or are too large", () => {
    const secret = parseDefinition(good + "\nkey sk-abcdefghijklmnop\n", "x");
    const markup = parseDefinition(good + "\n<script>alert(1)</script>\n", "x");
    const big = parseDefinition(good + "a b ".repeat(LIBRARY_LIMITS.rulesBytes / 3), "x");
    for (const result of [secret, markup, big]) {
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors[0]?.field).toBe("rules");
    }
    if (!secret.ok) expect(JSON.stringify(secret)).not.toContain("sk-abcdefghijklmnop");
  });

  it("strips control characters from the rules before keeping them", () => {
    const result = parseDefinition(good.replace("Test first.", "Test\u0007 first."), "x");
    expect(result.ok && result.definition.rules.includes("\u0007")).toBe(false);
  });

  it("refuses a file without front matter or with a bad slug", () => {
    expect(parseDefinition("just text", "x").ok).toBe(false);
    expect(parseDefinition(good, "Bad Slug!").ok).toBe(false);
  });
});

describe("the shipped agent files", () => {
  it("are the eight roles, matching the shared rules' role list", () => {
    const slugs = shippedFiles.map((name) => name.replace(/\.md$/, "")).sort();
    expect(slugs).toEqual([
      "builder",
      "generalist",
      "qa-tester",
      "quick-fix",
      "release-keeper",
      "reviewer",
      "spec-writer",
      "ux-designer",
    ]);
    // The file's `name:` stays a slug for Claude Code; the role is that slug in words.
    const rules = STANDING_RULES[0]?.toLowerCase() ?? "";
    for (const slug of slugs) expect(rules).toContain(`\`${slug.replace(/-/g, " ")}\``);
    expect(slugs).toHaveLength(8);
  });

  it("all parse, with a version and a short line", () => {
    for (const name of shippedFiles) {
      const result = parseDefinition(read(name), name.replace(/\.md$/, ""));
      expect(result.ok, name).toBe(true);
      if (!result.ok) continue;
      expect(result.definition.version).toBeGreaterThanOrEqual(1);
      expect(result.definition.short.length, name).toBeGreaterThan(0);
    }
  });

  it("still carry the front matter keys Claude Code needs as a helper", () => {
    for (const name of shippedFiles) {
      const text = read(name);
      for (const key of ["name:", "description:", "tools:", "model:"])
        expect(text, name).toContain(`\n${key}`);
    }
  });
});

describe("shared words and checks", () => {
  it("uses the spec's refusal words for secrets and markup", () => {
    expect(REFUSAL.secret).toBe("That looks like a secret, so nothing was saved.");
    expect(REFUSAL.markup).toBe("Plain text only. Remove the markup and try again.");
    const secret = parseDefinition(good + "\nkey sk-abcdefghijklmnop\n", "x");
    const markup = parseDefinition(good + "\n<script>x</script>\n", "x");
    expect(!secret.ok && secret.errors[0]?.reason).toBe(REFUSAL.secret);
    expect(!markup.ok && markup.errors[0]?.reason).toBe(REFUSAL.markup);
  });

  it("exports one address pattern and the limits on agents and projects", () => {
    expect(AGENT_SLUG.test("ios-builder")).toBe(true);
    expect(AGENT_SLUG.test("Bad Slug")).toBe(false);
    expect(LIBRARY_LIMITS).toMatchObject({ agents: 40, projects: 20, projectName: 60 });
  });

  it("allows only Sonnet or Haiku models, and known tools", () => {
    expect(checkModel("claude-sonnet-5-5")).toBeUndefined();
    expect(checkModel("claude-opus-5-6")).toEqual({ field: "model", reason: REFUSAL.model });
    expect(checkModel("not a model!")).toEqual({ field: "model", reason: REFUSAL.model });
    expect(checkTools(["Read", "Edit"])).toBeUndefined();
    expect(checkTools(["Read", "Hack"])).toEqual({ field: "tools", reason: REFUSAL.tools });
  });
});

describe("invisible text", () => {
  const hidden = ["\u202e", "\u200b", "\u061c", "\u2028", "\u2029", "\u{e0041}", "\ufeff", "\u2066"];

  it("is refused in the name, short line and description with fixed words", () => {
    // The file format itself folds U+2028 and U+2029 into line breaks, so those two are checked directly below.
    for (const mark of hidden.filter((m) => m !== "\u2028" && m !== "\u2029")) {
      for (const field of ["name", "short", "description"] as const) {
        const text = good.replace(/^(name|short|description): (.*)$/gm, (line, key: string, value: string) =>
          key === field ? `${key}: ${value.slice(0, 2)}${mark}${value.slice(2)}` : line,
        );
        const result = parseDefinition(text, "x");
        expect(result.ok, `${field} ${mark.codePointAt(0)?.toString(16)}`).toBe(false);
      }
    }
  });

  it("is refused by checkLine for every mark, with fixed words", () => {
    for (const mark of hidden)
      expect(checkLine("short", `Builds${mark}.`, 90), mark.codePointAt(0)?.toString(16)).toEqual({
        field: "short",
        reason: REFUSAL.markup,
      });
  });

  it("is stripped from the rules", () => {
    for (const mark of hidden) {
      const result = parseDefinition(good.replace("Test first.", `Test${mark} first.`), "x");
      expect(result.ok && result.definition.rules.includes(mark), mark.codePointAt(0)?.toString(16)).toBe(
        false,
      );
    }
  });
});
