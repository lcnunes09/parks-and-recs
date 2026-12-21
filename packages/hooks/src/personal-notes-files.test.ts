import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { NOTE_END, NOTE_RULES, NOTE_START, noteBlock } from "./personal-notes.ts";
import {
  addNoteToFile,
  noteIsInFile,
  refreshApprovedNote,
  refreshNoteInFile,
  refreshNoteDetailed,
  removeNoteFromFile,
} from "./personal-notes-files.ts";
import { recordApproval } from "./repair.ts";

const fresh = () => join(mkdtempSync(join(tmpdir(), "personal-notes-")), ".claude", "CLAUDE.md");

describe("the managed block on disk", () => {
  it("creates the file when there is none, and removes it again when nothing else was in it", () => {
    const path = fresh();
    expect(addNoteToFile(path)).toBe("added");
    expect(noteIsInFile(path)).toBe(true);
    expect(removeNoteFromFile(path)).toBe("removed");
    expect(existsSync(path)).toBe(false);
  });

  it("keeps a backup of the owner's file before the first change and keeps her lines", () => {
    const path = fresh();
    addNoteToFile(path);
    writeFileSync(path, `my rule\n\n${readFileSync(path, "utf8")}`);
    expect(removeNoteFromFile(path)).toBe("removed");
    expect(readFileSync(path, "utf8")).toBe("my rule\n");
  });

  it("says when nothing needed to change", () => {
    const path = fresh();
    expect(removeNoteFromFile(path)).toBe("absent");
    addNoteToFile(path);
    expect(addNoteToFile(path)).toBe("already there");
  });

  it("backs up an existing file once, byte for byte", () => {
    const path = fresh();
    addNoteToFile(path);
    removeNoteFromFile(path);
    writeFileSync(path, "original\n");
    addNoteToFile(path);
    expect(readFileSync(`${path}.parks-and-recs-backup`, "utf8")).toBe("original\n");
  });

  it("leaves a file with broken markers untouched and says why", () => {
    const path = fresh();
    addNoteToFile(path);
    const broken = readFileSync(path, "utf8").replace("<!-- parks-and-recs:end -->", "");
    writeFileSync(path, broken);
    expect(() => addNoteToFile(path)).toThrow(/left untouched/);
    expect(readFileSync(path, "utf8")).toBe(broken);
  });
});

describe("refreshing the block when the office is updated", () => {
  const older = `before\n\n${NOTE_START}\nold text\n${NOTE_END}\n\nafter\n`;

  it("brings an older block up to date in place, keeps every other line and backs the file up", () => {
    const path = fresh();
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, older);
    expect(refreshNoteInFile(path)).toBe("refreshed");
    expect(readFileSync(path, "utf8")).toBe(`before\n\n${noteBlock()}\nafter\n`);
    expect(readFileSync(`${path}.parks-and-recs-backup`, "utf8")).toBe(older);
  });

  it("refreshes a file with Windows line endings instead of skipping it", () => {
    const path = fresh();
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, older.replaceAll("\n", "\r\n"));
    expect(refreshNoteInFile(path)).toBe("refreshed");
    expect(readFileSync(path, "utf8")).toBe(`before\n\n${noteBlock()}\nafter\n`.replaceAll("\n", "\r\n"));
  });

  it("does not add a block where there is none, and does not create a file", () => {
    const path = fresh();
    expect(refreshNoteInFile(path)).toBe("absent");
    expect(existsSync(path)).toBe(false);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "mine\n");
    expect(refreshNoteInFile(path)).toBe("absent");
    expect(readFileSync(path, "utf8")).toBe("mine\n");
  });

  it("keeps the first backup, which may hold her file from before the office touched it", () => {
    const path = fresh();
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "my original\n");
    addNoteToFile(path);
    writeFileSync(path, older);
    expect(refreshNoteInFile(path)).toBe("refreshed");
    expect(readFileSync(`${path}.parks-and-recs-backup`, "utf8")).toBe("my original\n");
  });

  it("writes nothing when the block is already current", () => {
    const path = fresh();
    addNoteToFile(path);
    expect(refreshNoteInFile(path)).toBe("current");
    expect(existsSync(`${path}.parks-and-recs-backup`)).toBe(false);
  });

  it("leaves a damaged block untouched and says so", () => {
    const path = fresh();
    mkdirSync(dirname(path), { recursive: true });
    const broken = `mine\n${NOTE_START}\nno end\n`;
    writeFileSync(path, broken);
    expect(refreshNoteInFile(path)).toBe("damaged");
    expect(readFileSync(path, "utf8")).toBe(broken);
  });

  it("refreshes only on a computer she connected, and never after she disconnected", () => {
    const path = fresh();
    const home = mkdtempSync(join(tmpdir(), "office-home-"));
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, older);
    expect(refreshApprovedNote(path, home)).toBe("not connected");
    expect(readFileSync(path, "utf8")).toBe(older);
    recordApproval(home);
    expect(refreshApprovedNote(path, home)).toBe("refreshed");
  });
});

describe("refreshing a block that lacks the lean habits (end to end, temporary home)", () => {
  it("adds the five lines, says how many, and a second run changes nothing", () => {
    const path = fresh();
    mkdirSync(dirname(path), { recursive: true });
    const olderRules = NOTE_RULES.slice(0, -5)
      .map((rule) => `- ${rule}`)
      .join("\n");
    const older = `mine\n\n${NOTE_START}\n## Parks & Recs office\n\n${olderRules}\n${NOTE_END}\n\nafter\n`;
    writeFileSync(path, older);
    expect(refreshNoteDetailed(path)).toEqual({ status: "refreshed", added: 5 });
    const once = readFileSync(path, "utf8");
    expect(once.split(NOTE_START)).toHaveLength(2);
    expect(once.startsWith("mine\n\n")).toBe(true);
    expect(once.endsWith("\nafter\n")).toBe(true);
    expect(refreshNoteDetailed(path)).toEqual({ status: "current", added: 0 });
    expect(readFileSync(path, "utf8")).toBe(once);
    expect(readFileSync(`${path}.parks-and-recs-backup`, "utf8")).toBe(older);
  });

  it("reports no added lines for absent and damaged blocks", () => {
    const path = fresh();
    expect(refreshNoteDetailed(path)).toEqual({ status: "absent", added: 0 });
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `mine\n${NOTE_START}\nno end\n`);
    expect(refreshNoteDetailed(path)).toEqual({ status: "damaged", added: 0 });
  });

  it("counts the added lines and keeps Windows line endings in a CRLF file", () => {
    const path = fresh();
    mkdirSync(dirname(path), { recursive: true });
    const olderRules = NOTE_RULES.slice(0, -5)
      .map((rule) => `- ${rule}`)
      .join("\n");
    const older = `mine\n\n${NOTE_START}\n## Parks & Recs office\n\n${olderRules}\n${NOTE_END}\n\nafter\n`;
    writeFileSync(path, older.replaceAll("\n", "\r\n"));
    expect(refreshNoteDetailed(path)).toEqual({ status: "refreshed", added: 5 });
    const text = readFileSync(path, "utf8");
    expect(text.replaceAll("\r\n", "")).not.toContain("\n");
    expect(text).toContain(`- ${NOTE_RULES.at(-1)}\r\n`);
  });
});
