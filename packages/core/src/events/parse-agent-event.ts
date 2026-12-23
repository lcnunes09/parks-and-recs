import { agentEventSchema, RULES, SOFT_FACTS, type AgentEvent } from "./agent-event-schema.ts";
import { HANDOFF_TYPES, USAGE_TYPES } from "./event-types.ts";

export interface ValidationError {
  /** The field that failed, e.g. "agentId". Empty when the whole input is wrong. */
  readonly field: string;
  /** "<field>: <rule>". Built from fixed text only, so it never contains the submitted value. */
  readonly reason: string;
}

export type ParseResult =
  | { readonly ok: true; readonly event: AgentEvent }
  | { readonly ok: false; readonly errors: readonly ValidationError[] };

/**
 * The single entry point for untrusted input. Everything downstream receives a
 * validated `AgentEvent`, never raw data.
 */
export function parseAgentEvent(raw: unknown): ParseResult {
  const result = agentEventSchema.safeParse(raw);
  if (result.success) return { ok: true, event: withoutDroppedFacts(result.data) };

  const errors = result.error.issues.map((issue): ValidationError => {
    const field = issue.path.map(String).join(".");
    // A missing field gets "is required" instead of the field's format rule.
    const rule =
      issue.code === "invalid_type" && issue.input === undefined && field ? RULES.required : issue.message;
    return { field, reason: field ? `${field}: ${rule}` : rule };
  });
  return { ok: false, errors };
}

/**
 * Removes soft facts that were dropped, a helper on a note that is not a hand-off, and token totals on a note
 * that does not end a turn, a helper or a session, so the note carries
 * only what is true (spec: "Unknown permission mode is dropped", "Helper named on a hand-off").
 */
function withoutDroppedFacts(parsed: ReturnType<typeof agentEventSchema.parse>): AgentEvent {
  const kept: Record<string, unknown> = { ...parsed };
  for (const fact of SOFT_FACTS) {
    const dropped =
      // eslint-disable-next-line security/detect-object-injection -- fact is one of the fixed SOFT_FACTS
      kept[fact] === undefined ||
      (fact === "helper" && !HANDOFF_TYPES.has(parsed.type)) ||
      (fact === "usage" && !USAGE_TYPES.has(parsed.type));
    // eslint-disable-next-line security/detect-object-injection, @typescript-eslint/no-dynamic-delete -- as above
    if (dropped) delete kept[fact];
  }
  // A followed agent is a name and a version together: one alone says nothing, so neither is kept.
  if (kept.agentName === undefined || kept.agentVersion === undefined) {
    delete kept.agentName;
    delete kept.agentVersion;
  }
  return kept as AgentEvent;
}
