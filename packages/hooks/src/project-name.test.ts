import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { fromWindowsPath, projectNameFor } from "./project-name.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("projectNameFor", () => {
  it("names the repository folder, even from deep inside it", () => {
    const root = mkdtempSync(join(tmpdir(), "proj-"));
    dirs.push(root);
    const repo = join(root, "parks-and-recs");
    mkdirSync(join(repo, ".git"), { recursive: true });
    mkdirSync(join(repo, "apps", "server"), { recursive: true });

    expect(projectNameFor(join(repo, "apps", "server"))).toBe("parks-and-recs");
  });

  it("falls back to the folder's own name outside a repository", () => {
    const root = mkdtempSync(join(tmpdir(), "loose-"));
    dirs.push(root);
    const folder = join(root, "notes");
    mkdirSync(folder);

    expect(projectNameFor(folder)).toBe("notes");
  });
});

describe("projectNameFor a Windows folder (connect-codex-windows-app)", () => {
  it("names only the folder when the Windows Codex app reports a Windows path, never the path", () => {
    expect(projectNameFor("C:\\Users\\owner\\dev\\mobile-app")).toBe("mobile-app");
  });

  it("reads a folder inside Ubuntu, as Windows names it, as the Ubuntu folder", () => {
    expect(projectNameFor("\\\\wsl.localhost\\Ubuntu\\home\\owner\\dev\\parks-and-recs")).toBe(
      "parks-and-recs",
    );
    expect(projectNameFor("\\\\wsl$\\Ubuntu\\home\\owner\\notes\\")).toBe("notes");
  });
});

describe("fromWindowsPath", () => {
  it("turns a drive path into the same folder as Ubuntu sees it", () => {
    expect(fromWindowsPath("C:\\Users\\owner\\dev\\app")).toBe("/mnt/c/Users/owner/dev/app");
    expect(fromWindowsPath("d:/work")).toBe("/mnt/d/work");
  });

  it("turns a path into Ubuntu back into the Ubuntu path", () => {
    expect(fromWindowsPath("\\\\wsl.localhost\\Ubuntu\\home\\owner\\dev")).toBe("/home/owner/dev");
  });

  it("leaves an ordinary Linux path alone", () => {
    expect(fromWindowsPath("/home/owner/dev")).toBe("/home/owner/dev");
  });

  it("never keeps a backslash, whatever the path looks like", () => {
    expect(fromWindowsPath("\\\\server\\share\\project")).not.toContain("\\");
  });
});
