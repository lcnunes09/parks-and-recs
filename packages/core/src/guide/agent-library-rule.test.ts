import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_FIX_TEXT_LENGTH, rulesToPaste } from "../connections/rows.ts";
import { guideBlock } from "./block.ts";
import { MAX_STANDING_RULES } from "./lean-habits.ts";
import { STANDING_RULES } from "./rules.ts";
import { GUIDE_CHANGES, GUIDE_VERSION } from "./version.ts";

const guide = readFileSync(
  new URL("../../../../docs/working-with-parks-and-recs.md", import.meta.url),
  "utf8",
);

describe("the agent library rule (guide version 7)", () => {
  it("keeps the block at its line limit by joining the two green-check lines", () => {
    expect(STANDING_RULES).toHaveLength(MAX_STANDING_RULES);
    const checks = STANDING_RULES.filter((line) => /checks have passed|already green/.test(line));
    expect(checks).toHaveLength(1);
    expect(checks[0]).toMatch(/never ask the owner to check whether checks are green/);
  });

  it("tells a thread to read the named agent, report it, and fall back to the plain role", () => {
    const rule = STANDING_RULES.find((line) => line.includes("agent library")) ?? "";
    expect(rule).toMatch(/owner named an agent|not one of the eight/);
    expect(rule).toContain("`Agent: <name>@<version>`");
    expect(rule).toMatch(/cannot read it, carry on as the plain role and say so/);
  });

  it("raises the version to 7 with a change entry", () => {
    expect(GUIDE_VERSION).toBeGreaterThanOrEqual(7);
    expect(GUIDE_CHANGES.find((change) => change.version === 7)?.summary).toMatch(/agent library/i);
  });

  it("puts the address only in the owner's copy from Connections, never in the public guide", () => {
    const address = "https://relay.example/l/0123456789abcdef0123456789abcdef";
    expect(rulesToPaste()).toBe(guideBlock());
    expect(rulesToPaste(address).split("\n").at(-1)).toBe(`Agent library: ${address}`);
    expect(rulesToPaste(address).split("\n").slice(0, -1).join("\n")).toBe(guideBlock());
    expect(guide).not.toMatch(/Agent library: https?:/);
    expect(guideBlock()).not.toContain("Agent library:");
    expect(guideBlock()).not.toMatch(/https?:\/\/[^\s<>]+\/l\//);
    // A custom relay domain gets the same treatment as the default one.
    const custom = "https://office.example.org/l/0123456789abcdef0123456789abcdef";
    expect(rulesToPaste(custom).split("\n").at(-1)).toBe(`Agent library: ${custom}`);
    expect(guideBlock()).not.toContain("example.org");
  });

  it("says a thread never copies the library address into pull requests, commits, specs or chat", () => {
    const rule = STANDING_RULES.find((line) => line.includes("agent library")) ?? "";
    expect(rule).toMatch(/never copy (that|the) address into pull requests, commits, specs or chat/i);
    // The rule ends with that sentence, so nothing after it can soften it.
    expect(rule.endsWith("Never copy that address into pull requests, commits, specs or chat.")).toBe(true);
  });

  it("holds no library-style address or relay host in the public guide or the cloud setup doc", () => {
    const cloudDoc = readFileSync(
      new URL("../../../../docs/cloud-project-setup.md", import.meta.url),
      "utf8",
    );
    for (const [name, text] of [
      ["the guide", guide],
      ["the cloud setup doc", cloudDoc],
    ] as const) {
      expect(text, name).not.toMatch(/\/l\/[0-9a-f]{32}/);
      expect(text, name).not.toMatch(/Agent library:\s*\S/);
      expect(text, name).not.toMatch(/https?:\/\/[^\s<>]*workers\.dev/);
      // Any host at all (a custom relay domain too) followed by a library path.
      expect(text, name).not.toMatch(/https?:\/\/[^\s<>]+\/l\/[^\s<>]+/);
    }
  });

  it("keeps the owner's copy under the 6000 characters the office window accepts for it", () => {
    // The web window imports the same MAX_FIX_TEXT_LENGTH, so the two can never drift apart.
    const longest = rulesToPaste(`https://relay.example/l/${"0".repeat(32)}`);
    expect(MAX_FIX_TEXT_LENGTH).toBe(6000);
    expect(longest.length).toBeLessThanOrEqual(MAX_FIX_TEXT_LENGTH);
  });

  it("is told in the guide's changelog", () => {
    expect(guide).toMatch(/^### Version 7$/m);
    expect(guide.split("\n")).toContain(`Guide version: ${GUIDE_VERSION}`);
  });
});
