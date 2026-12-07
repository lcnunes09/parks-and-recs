import { mkdtempSync, readFileSync, statSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { readIfThere, writeAtomically, writeBackup } from "./cli-io.ts";

const folders: string[] = [];
const fresh = (): string => {
  const folder = mkdtempSync(join(tmpdir(), "cli-io-"));
  folders.push(folder);
  return folder;
};
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe("the connect commands' file helpers", () => {
  it("reads a file, or says there is none", () => {
    const folder = fresh();
    writeFileSync(join(folder, "a.json"), "{}");
    expect(readIfThere(join(folder, "a.json"))).toBe("{}");
    expect(readIfThere(join(folder, "missing.json"))).toBeUndefined();
  });

  it("writes a new file readable only by you, creating its folder (a first ~/.codex)", () => {
    const path = join(fresh(), ".codex", "hooks.json");
    writeAtomically(path, '{"hooks":{}}\n');
    expect(readFileSync(path, "utf8")).toBe('{"hooks":{}}\n');
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(existsSync(`${path}.parks-and-recs-tmp`)).toBe(false);
  });

  it("keeps an existing file's permissions when it replaces it", () => {
    const path = join(fresh(), "settings.json");
    writeFileSync(path, "{}", { mode: 0o644 });
    writeAtomically(path, '{"a":1}');
    expect(statSync(path).mode & 0o777).toBe(0o644);
  });

  it("backs up the original, or an empty file when there was none, readable only by you", () => {
    const folder = fresh();
    writeBackup(join(folder, "with.bak"), "original");
    writeBackup(join(folder, "without.bak"), undefined);
    expect(readFileSync(join(folder, "with.bak"), "utf8")).toBe("original");
    expect(readFileSync(join(folder, "without.bak"), "utf8")).toBe("");
    expect(statSync(join(folder, "with.bak")).mode & 0o777).toBe(0o600);
  });
});
