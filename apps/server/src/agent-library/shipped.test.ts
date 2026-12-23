import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { cachedShippedAgents, loadShippedAgents } from "./shipped.ts";

describe("loadShippedAgents", () => {
  it("reads the eight shipped files from the repository", () => {
    const agents = loadShippedAgents(new URL("../../../../team/agents/", import.meta.url));
    expect(agents.map((a) => a.slug)).toEqual([
      "builder",
      "generalist",
      "qa-tester",
      "quick-fix",
      "release-keeper",
      "reviewer",
      "spec-writer",
      "ux-designer",
    ]);
  });

  it("skips a missing folder instead of failing", () => {
    expect(loadShippedAgents(new URL("file:///no/such/folder/"))).toEqual([]);
  });
});

describe("cachedShippedAgents", () => {
  it("re-reads only when a file changed", () => {
    const dir = fs.mkdtempSync(join(tmpdir(), "shipped-"));
    const source = fs.readFileSync(new URL("../../../../team/agents/builder.md", import.meta.url), "utf8");
    const file = join(dir, "builder.md");
    fs.writeFileSync(file, source);
    const folder = pathToFileURL(`${dir}/`);
    const read = cachedShippedAgents(folder);
    const first = read();
    expect(read()).toBe(first);
    fs.writeFileSync(file, source.replace("version: 1", "version: 2"));
    fs.utimesSync(file, new Date(Date.now() + 5000), new Date(Date.now() + 5000));
    expect(read()[0]?.version).toBe(2);
  });
});
