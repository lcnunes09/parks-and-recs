import { readdirSync, readFileSync, statSync } from "node:fs";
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

/**
 * Reads the shipped files again only when one changed (its size or modified time), so a page that asks often does
 * not parse eight files each time, yet a release still shows up without a restart.
 */
export function cachedShippedAgents(folder: URL): () => AgentDefinition[] {
  let signature = "";
  let cached: AgentDefinition[] = [];
  return () => {
    let now: string;
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- the repository's own fixed folder
      now = readdirSync(folder)
        .filter((name) => name.endsWith(".md"))
        .sort()
        // eslint-disable-next-line security/detect-non-literal-fs-filename -- a name listed from that folder
        .map((name) => `${name}:${String(statSync(new URL(name, folder)).mtimeMs)}`)
        .join("|");
    } catch {
      now = "";
    }
    if (now !== signature || signature === "") {
      cached = loadShippedAgents(folder);
      signature = now;
    }
    return cached;
  };
}
