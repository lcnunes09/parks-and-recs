import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { projectNameFor } from "./project-name.ts";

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
