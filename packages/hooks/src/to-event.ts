import { parseAgentEvent, type AgentEvent } from "@parks-and-recs/core";
import { HANDOFF_HOOKS, HOOK_TO_EVENT, isHookName } from "./hook-mapping.ts";

export interface ReporterContext {
  /** The character for main sessions and for helpers that are not on the roster. */
  readonly defaultAgent: string;
  readonly rosterIds: ReadonlySet<string>;
  readonly now: Date;
  readonly newId: () => string;
  /** Returns the project folder's name for a working folder (never the path itself). */
  readonly projectFor: (cwd: string) => string;
}

const MAX_ID_LENGTH = 128;

/** Turns any text into a safe id (letters, digits, . _ : -), or undefined if nothing is left. */
export function toId(raw: string): string | undefined {
  const cleaned = raw.replace(/[^A-Za-z0-9._:-]/g, "-").slice(0, MAX_ID_LENGTH);
  return cleaned.length > 0 ? cleaned : undefined;
}

const pad = (n: number): string => String(n).padStart(2, "0");

/** "2026-12-04T08:00:00-07:00": the computer's local time with its offset (project rule: local time). */
export function localIsoWithOffset(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  return (
    `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

const textField = (payload: Record<string, unknown>, key: string): string | undefined => {
  // eslint-disable-next-line security/detect-object-injection -- key is one of our fixed field names
  const value = payload[key];
  return typeof value === "string" ? value : undefined;
};

/**
 * Builds the activity note for one hook call. It reads ONLY session_id, cwd, tool_name and agent_type;
 * prompts, commands, file contents, replies and paths are never touched (allow-list, not pass-through).
 * Returns null when there is nothing safe and valid to send.
 */
export function toEvent(hookName: string, payload: unknown, context: ReporterContext): AgentEvent | null {
  if (!isHookName(hookName) || typeof payload !== "object" || payload === null) return null;
  const fields = payload as Record<string, unknown>;

  const sessionId = toId(textField(fields, "session_id") ?? "");
  const cwd = textField(fields, "cwd");
  if (sessionId === undefined || cwd === undefined) return null;

  const helper = textField(fields, "agent_type");
  const isRosterHelper =
    helper !== undefined && context.rosterIds.has(helper) && !HANDOFF_HOOKS.has(hookName);
  const tool = toId(textField(fields, "tool_name") ?? "");
  const toolIsPlainName = tool !== undefined && tool === textField(fields, "tool_name");

  const result = parseAgentEvent({
    eventId: context.newId(),
    agentId: isRosterHelper ? helper : context.defaultAgent,
    sessionId,
    project: toId(context.projectFor(cwd)) ?? "unknown",
    // eslint-disable-next-line security/detect-object-injection -- hookName was checked by isHookName
    type: HOOK_TO_EVENT[hookName],
    occurredAt: localIsoWithOffset(context.now),
    source: "claude_code_hook",
    ...(toolIsPlainName ? { tool } : {}),
  });
  return result.ok ? result.event : null;
}
