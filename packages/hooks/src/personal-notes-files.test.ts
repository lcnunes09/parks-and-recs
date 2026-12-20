import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { addNoteToFile, noteIsInFile, removeNoteFromFile } from "./personal-notes-files.ts";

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
