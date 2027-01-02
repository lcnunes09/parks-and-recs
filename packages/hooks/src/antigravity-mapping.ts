import { parseAgentEvent, type AgentEvent, type EventType } from "@parks-and-recs/core";
import { firstLinesOf, threadTitleOf } from "./first-lines.ts";
import { localIsoWithOffset, toId, topicOf, type ReporterContext } from "./to-event.ts";

/**
 * Antigravity lifecycle hooks reported to the office (add-antigravity-agent).
 * Antigravity has no PermissionRequest or SessionEnd hook today: permission prompts stay in Antigravity,
 * multiple-choice questions (`ask_question`) still move the teammate into Needs you, and idle sessions clear
 * via the office's existing quiet timeouts.
 */
export const ANTIGRAVITY_HOOK_TO_EVENT = {
  SessionStart: "session_started",
  PreInvocation: "prompt_received",
  PreToolUse: "tool_started",
  PostToolUse: "tool_finished",
  Stop: "reply_ready",
} as const satisfies Record<string, EventType>;

export type AntigravityHookName = keyof typeof ANTIGRAVITY_HOOK_TO_EVENT;

export const ANTIGRAVITY_HOOK_NAMES = Object.keys(ANTIGRAVITY_HOOK_TO_EVENT) as AntigravityHookName[];

const MAX_MODEL_LENGTH = 64;
const MAX_ROLE_TITLE_LENGTH = 48;
const MODEL_OK = /^[a-z0-9][a-z0-9.-]{0,63}$/;

/** Sanitizes the short `Role` label passed to `invoke_subagent` into a safe one-line thread title. */
function subagentTitleOf(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  const clean = raw
    // eslint-disable-next-line no-control-regex -- strip control chars from subagent label
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_ROLE_TITLE_LENGTH)
    .trim();
  return clean.length > 0 ? clean : undefined;
}

/** Turns Antigravity's `modelName` into a safe lowercase slug matching `MODEL_PATTERN`, or undefined. */
export function normalizeModelName(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, MAX_MODEL_LENGTH)
    .replace(/[-.]+$/, "");
  return MODEL_OK.test(slug) ? slug : undefined;
}

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

const textField = (fields: Record<string, unknown>, key: string): string | undefined => {
  // eslint-disable-next-line security/detect-object-injection -- key is one of our fixed field names
  const value = fields[key];
  return typeof value === "string" ? value : undefined;
};

/** Reads the working folder from `cwd`, falling back to the first entry of `workspacePaths`. */
function cwdOf(fields: Record<string, unknown>): string | undefined {
  const cwd = textField(fields, "cwd");
  if (cwd !== undefined && cwd.trim().length > 0) return cwd;
  const paths = fields.workspacePaths;
  if (Array.isArray(paths) && typeof paths[0] === "string" && paths[0].trim().length > 0) {
    return paths[0];
  }
  return undefined;
}

/** Reads `toolCall.args.TypeName` from an `invoke_subagent` hook payload, if present. */
export function invokeSubagentTypeName(payload: unknown): string | undefined {
  const fields = asRecord(payload);
  const toolCall = fields === undefined ? undefined : asRecord(fields.toolCall);
  if (toolCall === undefined || textField(toolCall, "name") !== "invoke_subagent") return undefined;
  const args = asRecord(toolCall.args);
  return args === undefined ? undefined : textField(args, "TypeName");
}

/**
 * Builds an allow-listed activity note from one Antigravity camelCase hook payload.
 * Reads ONLY `conversationId`, `cwd`/`workspacePaths`, `modelName`, `invocationNum`, `toolCall.name`,
 * `toolCall.args.TypeName` (strictly for `invoke_subagent`, matched against `rosterIds`),
 * `toolCall.args.Role` (strictly on `PreToolUse` of `invoke_subagent`, sanitized to 48 chars), and `lastUserInput`
 * (strictly on `PreInvocation` when `invocationNum === 0`, passed only to `firstLinesOf()` and discarded).
 * Never sends prompts, replies, code, commands, file paths, transcripts, or secrets.
 */
export function antigravityToEvent(
  hookName: string,
  payload: unknown,
  context: ReporterContext,
): AgentEvent | null {
  const baseType = new Map<string, EventType>(Object.entries(ANTIGRAVITY_HOOK_TO_EVENT)).get(hookName);
  const fields = asRecord(payload);
  if (baseType === undefined || fields === undefined) return null;

  // Mid-turn model calls (invocationNum > 0) must not emit repeated prompt_received notes.
  if (hookName === "PreInvocation" && fields.invocationNum !== 0) return null;

  const sessionId = toId(textField(fields, "conversationId") ?? "");
  const cwd = cwdOf(fields);
  if (sessionId === undefined || cwd === undefined) return null;

  const toolCall = asRecord(fields.toolCall);
  const rawTool = toolCall === undefined ? undefined : textField(toolCall, "name");
  const cleanTool = rawTool === undefined ? undefined : toId(rawTool);
  const tool = cleanTool !== undefined && cleanTool === rawTool ? cleanTool : undefined;

  let type: EventType = baseType;
  let helper: string | undefined;
  let subagentTitle: string | undefined;
  if (tool === "invoke_subagent" && (hookName === "PreToolUse" || hookName === "PostToolUse")) {
    const args = asRecord(toolCall?.args);
    const typeName = args === undefined ? undefined : textField(args, "TypeName");
    if (typeName !== undefined && context.rosterIds.has(typeName)) {
      // invoke_subagent launches the child asynchronously and returns right away; PostToolUse is NOT completion.
      if (hookName === "PostToolUse") return null;
      type = "subagent_started";
      helper = typeName;
    }
    if (hookName === "PreToolUse") {
      subagentTitle = subagentTitleOf(args === undefined ? undefined : textField(args, "Role"));
    }
  }

  const prompt = hookName === "PreInvocation" ? textField(fields, "lastUserInput") : undefined;
  const lines = prompt === undefined ? {} : firstLinesOf(prompt);
  const sessionName = subagentTitle ?? (prompt === undefined ? undefined : threadTitleOf(prompt));
  const model = normalizeModelName(textField(fields, "modelName"));
  const topic = context.shareTopic === true && prompt !== undefined ? topicOf(prompt) : undefined;

  const result = parseAgentEvent({
    eventId: context.newId(),
    agentId: context.defaultAgent,
    sessionId,
    project: toId(context.projectFor(cwd)) ?? "unknown",
    type,
    occurredAt: localIsoWithOffset(context.now),
    source: "antigravity_hook",
    ...(tool !== undefined && helper === undefined ? { tool } : {}),
    ...(helper !== undefined ? { helper } : {}),
    ...(model !== undefined ? { model } : {}),
    ...(sessionName !== undefined ? { sessionName } : {}),
    ...(context.runsIn !== undefined ? { runsIn: context.runsIn } : {}),
    ...(lines.role !== undefined ? { role: lines.role } : {}),
    ...(lines.feature !== undefined ? { feature: lines.feature } : {}),
    ...(lines.project !== undefined ? { projectName: lines.project } : {}),
    ...(lines.agent !== undefined ? { agentName: lines.agent } : {}),
    ...(lines.agentVersion !== undefined ? { agentVersion: lines.agentVersion } : {}),
    ...(topic !== undefined ? { topic } : {}),
  });
  return result.ok ? result.event : null;
}
