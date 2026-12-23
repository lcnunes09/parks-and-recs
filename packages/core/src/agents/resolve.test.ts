import { describe, expect, it } from "vitest";
import type { AgentDefinition } from "./definition.ts";
import { resolveDefinition, useDefault, type OwnerVersion } from "./resolve.ts";

const shipped = (version: number, rules = "Shipped words"): AgentDefinition => ({
  slug: "builder",
  name: "builder",
  short: "Builds.",
  description: "Builds things.",
  rules,
  parts: {},
  model: undefined,
  tools: [],
  version,
});
const owner = (version: number, base: number, source: OwnerVersion["source"] = "edited"): OwnerVersion => ({
  definition: { ...shipped(version, `Owner words ${version}`) },
  baseShippedVersion: base,
  source,
});

describe("resolveDefinition", () => {
  it("uses the shipped words when the owner has no version", () => {
    const result = resolveDefinition(shipped(1), []);
    expect(result).toMatchObject({ source: "Default", newerShipped: false });
    expect(result.definition.rules).toBe("Shipped words");
  });

  it("uses the owner's latest version and says so", () => {
    const result = resolveDefinition(shipped(1), [owner(2, 1), owner(3, 1)]);
    expect(result.definition.version).toBe(3);
    expect(result.source).toBe("Edited by you");
  });

  it("labels a retrospective proposal that was accepted", () => {
    expect(resolveDefinition(shipped(1), [owner(2, 1, "retrospective")]).source).toBe(
      "Proposed by the retrospective",
    );
  });

  it("offers a newer shipped version but never applies it", () => {
    const result = resolveDefinition(shipped(2), [owner(2, 1)]);
    expect(result.newerShipped).toBe(true);
    expect(result.definition.rules).toBe("Owner words 2");
  });

  it("offers nothing when the owner has seen the shipped version", () => {
    expect(resolveDefinition(shipped(2), [owner(2, 2)]).newerShipped).toBe(false);
  });
});

describe("useDefault", () => {
  it("makes the shipped words a new version after the latest", () => {
    const next = useDefault(shipped(2), [owner(2, 1), owner(4, 1)]);
    expect(next).toMatchObject({ baseShippedVersion: 2, source: "default" });
    expect(next.definition).toMatchObject({ version: 5, rules: "Shipped words" });
  });

  it("starts at version 1 when there is no history", () => {
    expect(useDefault(shipped(1), []).definition.version).toBe(1);
  });
});
