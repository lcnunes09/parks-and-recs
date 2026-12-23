import { readdirSync, readFileSync } from "node:fs";
import { parseDefinition, type AgentDefinition } from "@parks-and-recs/core";

/** The shipped defaults in `team/agents/`. A file that no longer parses is skipped, never half-read. */
export function loadShippedAgents(folder: URL): AgentDefinition[] {
  let names: string[];
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the repository's own fixed folder
    names = readdirSync(folder).filter((name) => name.endsWith(".md"));
  } catch {
    return [];
  }
  return names.sort().flatMap((name) => {
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- a name listed from that fixed folder
      const parsed = parseDefinition(readFileSync(new URL(name, folder), "utf8"), name.replace(/\.md$/, ""));
      return parsed.ok ? [parsed.definition] : [];
    } catch {
      return [];
    }
  });
}
