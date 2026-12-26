import type { AgentDefinition } from "./definition.ts";

/** What the retrospective may say about a teammate: new words, and (only to be checked) the model and tools. */
export interface Suggestion {
  readonly short?: string;
  readonly description?: string;
  readonly rules: string;
  readonly model?: string;
  readonly tools?: readonly string[];
}

/** The agent as the library holds it today. */
export interface CurrentAgent {
  readonly definition: AgentDefinition;
  readonly shared: boolean;
  readonly projects: readonly string[];
}

export interface SuggestedDraft {
  readonly short: string;
  readonly description: string;
  readonly rules: string;
  readonly model: string | undefined;
  readonly tools: readonly string[];
  readonly shared: boolean;
  readonly projects: readonly string[];
}

export type SuggestionResult =
  | { readonly ok: true; readonly draft: SuggestedDraft }
  | { readonly ok: false; readonly reason: "widens" | "same" };

const sameTools = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && [...a].sort().join("\n") === [...b].sort().join("\n");

/**
 * Turns a retrospective suggestion into a proposed new version (shared-agent-library, weekly-retrospective).
 *
 * A suggestion may change an agent's words only. The model, tools, sharing and projects always come from the current
 * version, and a suggestion that names a different model or tool list is refused ("widens") rather than trimmed, so
 * the owner is never shown half of what was meant. Pure: no storage, no clock.
 */
export function suggestionDraft(current: CurrentAgent, suggestion: Suggestion): SuggestionResult {
  const { definition } = current;
  if (suggestion.model !== undefined && suggestion.model !== definition.model)
    return { ok: false, reason: "widens" };
  if (suggestion.tools !== undefined && !sameTools(suggestion.tools, definition.tools))
    return { ok: false, reason: "widens" };
  const short = suggestion.short ?? definition.short;
  const description = suggestion.description ?? definition.description;
  if (
    short === definition.short &&
    description === definition.description &&
    suggestion.rules === definition.rules
  )
    return { ok: false, reason: "same" };
  return {
    ok: true,
    draft: {
      short,
      description,
      rules: suggestion.rules,
      model: definition.model,
      tools: definition.tools,
      shared: current.shared,
      projects: current.projects,
    },
  };
}
