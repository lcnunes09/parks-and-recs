import { toolKind, type ToolKind } from "./harness-words.ts";

/**
 * The small effect the 3D office draws at an agent's desk while it uses a tool (show-tool-effects): a radar while
 * it searches, sparks while it edits, a terminal screen while it runs a command, and nothing extra otherwise.
 */
export type ToolEffect = "search" | "edit" | "run" | "none";

/**
 * Most tools already have a kind (`toolKind`, which also picks the tag icon and the gate words), so the effect
 * follows that one table and the two never disagree. Only the names whose effect differs from their kind are
 * listed here: code searches (their kind is "reading", like Read, which only types) and Codex's patch tool.
 */
const BY_NAME: ReadonlyMap<string, ToolEffect> = new Map([
  ["Grep", "search"],
  ["Glob", "search"],
  ["ToolSearch", "search"],
  ["apply_patch", "edit"],
]);

const BY_KIND: ReadonlyMap<ToolKind, ToolEffect> = new Map([
  ["web", "search"],
  ["editing", "edit"],
  ["command", "run"],
]);

/**
 * The effect for a tool, from its exact NAME only, never its input: a name that merely contains "search" just
 * types, because guessing from parts of a label would make the effect lie.
 */
export function toolEffect(tool: string | undefined): ToolEffect {
  if (tool === undefined) return "none";
  return BY_NAME.get(tool) ?? BY_KIND.get(toolKind(tool)) ?? "none";
}
