import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { definitionReader } from "./definitions.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function agentsFolder() {
  const root = mkdtempSync(join(tmpdir(), "office-team-"));
  dirs.push(root);
  mkdirSync(join(root, "agents"));
  writeFileSync(join(root, "agents", "builder.md"), "---\ntools: Read\n---\n");
  writeFileSync(join(root, "secret.md"), "not for the office");
  return pathToFileURL(join(root, "agents") + "/");
}

describe("definitionReader", () => {
  it("reads a definition file from the agents folder", () => {
    const read = definitionReader(agentsFolder());

    expect(read("builder.md")).toBe("---\ntools: Read\n---\n");
  });

  it("answers nothing for a missing file or anything that is not a plain file name", () => {
    const read = definitionReader(agentsFolder());

    expect(read("missing.md")).toBeUndefined();
    expect(read("../secret.md")).toBeUndefined();
    expect(read("sub/builder.md")).toBeUndefined();
  });
});
