import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  NOTE_END,
  NOTE_RULES,
  NOTE_START,
  hasNote,
  noteBlock,
  planAddNote,
  planRemoveNote,
} from "./personal-notes.ts";

const mine = "# My own rules\n\n- Be kind to the build.\n";

describe("the managed block in the personal Claude instructions", () => {
  it("holds the standing rules, between two markers", () => {
    const block = noteBlock();
    expect(block.startsWith(NOTE_START)).toBe(true);
    expect(block.trimEnd().endsWith(NOTE_END)).toBe(true);
    expect(block).toMatch(/subscribe to its check and review activity/i);
    expect(block).toMatch(/instead of polling/i);
    expect(block).toMatch(/checks have passed on the current head/i);
    expect(block).toMatch(/re-check at once/i);
    expect(block).toMatch(/never ask the owner to check/i);
    expect(block).toMatch(/Role:/);
  });

  it("is added at the end of a file with the owner's own lines, leaving them untouched", () => {
    const plan = planAddNote(mine);
    expect(plan.changed).toBe(true);
    expect(plan.newText.startsWith(mine)).toBe(true);
    expect(hasNote(plan.newText)).toBe(true);
  });

  it("creates the file text when there was none", () => {
    const plan = planAddNote(undefined);
    expect(plan.changed).toBe(true);
    expect(plan.newText).toBe(noteBlock());
  });

  it("is idempotent: adding twice changes nothing the second time", () => {
    const once = planAddNote(mine).newText;
    const twice = planAddNote(once);
    expect(twice.changed).toBe(false);
    expect(twice.newText).toBe(once);
  });

  it("brings an out-of-date block up to date in place, keeping the lines around it", () => {
    const old = `before\n\n${NOTE_START}\nold text\n${NOTE_END}\n\nafter\n`;
    const plan = planAddNote(old);
    expect(plan.changed).toBe(true);
    expect(plan.newText.startsWith("before\n\n")).toBe(true);
    expect(plan.newText.endsWith("\n\nafter\n")).toBe(true);
    expect(plan.newText).not.toContain("old text");
  });

  it("removes exactly its own block and gives back the original bytes", () => {
    const added = planAddNote(mine).newText;
    expect(planRemoveNote(added)).toBe(mine);
  });

  it("removes a block in the middle without joining the lines around it", () => {
    const text = `before\n\n${noteBlock()}\nafter\n`;
    expect(planRemoveNote(text)).toBe("before\n\nafter\n");
  });

  it("leaves a file without a block as it is", () => {
    expect(planRemoveNote(mine)).toBe(mine);
  });

  it("leaves the file alone when the markers are broken, instead of guessing", () => {
    const broken = `${mine}\n${NOTE_START}\nno end marker\n`;
    expect(() => planAddNote(broken)).toThrow(/left untouched/);
    expect(() => planRemoveNote(broken)).toThrow(/left untouched/);
  });

  it("does not mistake the markers quoted inside another line for a block", () => {
    const quoted = `Mentioning ${NOTE_START} in a sentence.\n`;
    expect(hasNote(quoted)).toBe(false);
  });
});

describe("the block when it is the only thing in the file", () => {
  it("removes to an empty file", () => {
    expect(planRemoveNote(noteBlock())).toBe("");
  });
});

describe("the docs", () => {
  it("print the same rules for cloud projects, so the two cannot drift", () => {
    const doc = readFileSync(new URL("../../../docs/cloud-crew.md", import.meta.url), "utf8");
    // The docs are wrapped by the formatter, so compare with line breaks and indents folded into single spaces.
    const flat = doc.replace(/\s+/g, " ");
    for (const rule of NOTE_RULES) expect(flat).toContain(`- ${rule}`);
  });
});
