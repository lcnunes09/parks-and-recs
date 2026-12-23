import { describe, expect, it } from "vitest";
import { loadShippedAgents } from "./shipped.ts";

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
