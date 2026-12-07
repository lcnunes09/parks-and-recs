import type { UsageTarget } from "./read-usage.ts";

/** The hooks whose notes carry token totals: the end of a turn, a helper's finish and a session's end. */
const MAIN_LOG_HOOKS = new Set(["Stop", "SessionEnd"]);
const HELPER_HOOK = "SubagentStop";
const PLAIN_ID = /^[A-Za-z0-9._:-]{1,64}$/;

const text = (fields: Record<string, unknown>, key: string): string | undefined => {
  // eslint-disable-next-line security/detect-object-injection -- key is one of our fixed field names
  const value = fields[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
};

/**
 * Which log to count for this hook, from Claude Code's own payload: the session's log (`transcript_path`) at the
 * end of a turn or a session, the helper's own log (`agent_transcript_path`, Claude Code 2.0.42+) when a helper
 * finishes. Anything missing or odd means "count nothing".
 */
export function usageTarget(hookName: string, payload: unknown): UsageTarget | undefined {
  if (typeof payload !== "object" || payload === null) return undefined;
  const fields = payload as Record<string, unknown>;
  const sessionId = text(fields, "session_id");
  if (sessionId === undefined) return undefined;
  if (MAIN_LOG_HOOKS.has(hookName)) {
    const path = text(fields, "transcript_path");
    return path === undefined ? undefined : { path, sessionId, part: "main", main: true };
  }
  if (hookName !== HELPER_HOOK) return undefined;
  const path = text(fields, "agent_transcript_path");
  const part = text(fields, "agent_id");
  if (path === undefined || part === undefined || !PLAIN_ID.test(part)) return undefined;
  return { path, sessionId, part, main: false };
}
