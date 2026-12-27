import type { AgentDefinition } from "./definition.ts";

/** The file a helper is saved as (the slug is already checked to be lower-case letters, digits and dashes). */
export const helperFileName = (slug: string): string => `${slug}.md`;

// A JSON string is a valid YAML double-quoted string, so quotes and line breaks in the words cannot add keys.
const quoted = (text: string): string => JSON.stringify(text);

/**
 * The helper file for one library agent, in the format Claude Code reads and `parseDefinition` reads back: front
 * matter with the version, then the rules (local-helper-files). Pure text, so a fake library can test it.
 */
export function renderHelperFile(agent: AgentDefinition): string {
  const front = [
    `name: ${quoted(agent.name)}`,
    `description: ${quoted(agent.description)}`,
    ...(agent.tools.length > 0 ? [`tools: ${quoted(agent.tools.join(", "))}`] : []),
    ...(agent.model === undefined ? [] : [`model: ${quoted(agent.model)}`]),
    `short: ${quoted(agent.short)}`,
    `version: ${String(agent.version)}`,
  ];
  return `---\n${front.join("\n")}\n---\n\n${agent.rules.trim()}\n`;
}
