import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BOOTSTRAP_END, BOOTSTRAP_START, bootstrapSection } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { placeLine } from "./place-line.ts";

const home = () => mkdtempSync(join(tmpdir(), "place-line-"));
const fileOf = (dir: string) => join(dir, ".claude", "CLAUDE.md");
const count = (text: string, part: string) => text.split(part).length - 1;

describe("placing the permanent line in the cloud computer's own instructions", () => {
  it("creates the file with the line between its markers when there is none", () => {
    const dir = home();
    expect(placeLine(dir)).toBe("placed");
    expect(readFileSync(fileOf(dir), "utf8")).toBe(`${bootstrapSection()}\n`);
  });

  it("adds the line once at the end of an existing file and leaves every other word untouched", () => {
    const dir = home();
    mkdirSync(join(dir, ".claude"));
    writeFileSync(fileOf(dir), "# My notes\nKeep this.\n");
    expect(placeLine(dir)).toBe("placed");
    const text = readFileSync(fileOf(dir), "utf8");
    expect(text.startsWith("# My notes\nKeep this.\n")).toBe(true);
    expect(text.endsWith(`${bootstrapSection()}\n`)).toBe(true);
  });

  it("is a no-op the second time, so the line is never twice", () => {
    const dir = home();
    placeLine(dir);
    const once = readFileSync(fileOf(dir), "utf8");
    expect(placeLine(dir)).toBe("already there");
    expect(readFileSync(fileOf(dir), "utf8")).toBe(once);
    expect(count(once, BOOTSTRAP_START)).toBe(1);
    expect(count(once, BOOTSTRAP_END)).toBe(1);
  });

  it("holds no address and no key", () => {
    const dir = home();
    placeLine(dir);
    expect(readFileSync(fileOf(dir), "utf8")).not.toMatch(/https?:\/\//);
  });

  it("is non-fatal and says so when the file cannot be written", () => {
    const dir = home();
    mkdirSync(join(dir, ".claude"));
    // A folder where the file should be makes writing fail on every platform.
    mkdirSync(fileOf(dir));
    expect(placeLine(dir)).toBe("not placed");
  });

  it("is not fooled by a start marker alone: a file with only one marker is left exactly as it was and reported", () => {
    const dir = home();
    mkdirSync(join(dir, ".claude"));
    const half = `# mine\n${BOOTSTRAP_START}\nhalf a line\n`;
    writeFileSync(fileOf(dir), half);
    expect(placeLine(dir)).toBe("not placed");
    expect(readFileSync(fileOf(dir), "utf8")).toBe(half);
    const onlyEnd = `x\n${BOOTSTRAP_END}\n`;
    writeFileSync(fileOf(dir), onlyEnd);
    expect(placeLine(dir)).toBe("not placed");
    expect(readFileSync(fileOf(dir), "utf8")).toBe(onlyEnd);
  });

  it("does not take two markers in the wrong order for a placed line", () => {
    const dir = home();
    mkdirSync(join(dir, ".claude"));
    const swapped = `${BOOTSTRAP_END}\nx\n${BOOTSTRAP_START}\n`;
    writeFileSync(fileOf(dir), swapped);
    expect(placeLine(dir)).toBe("not placed");
    expect(readFileSync(fileOf(dir), "utf8")).toBe(swapped);
  });

  it("leaves a file alone when its folder cannot be made (a plain file where the folder should be), even as root", () => {
    const dir = home();
    writeFileSync(join(dir, ".claude"), "i am a file, not a folder");
    expect(placeLine(dir)).toBe("not placed");
    expect(readFileSync(join(dir, ".claude"), "utf8")).toBe("i am a file, not a folder");
  });

  it("brings an outdated line between its markers up to date and leaves every other word untouched", () => {
    const dir = home();
    mkdirSync(join(dir, ".claude"));
    writeFileSync(fileOf(dir), `# mine\n${BOOTSTRAP_START}\nan older line\n${BOOTSTRAP_END}\nafter\n`);
    expect(placeLine(dir)).toBe("updated");
    expect(readFileSync(fileOf(dir), "utf8")).toBe(`# mine\n${bootstrapSection()}\nafter\n`);
    expect(placeLine(dir)).toBe("already there");
  });
});
