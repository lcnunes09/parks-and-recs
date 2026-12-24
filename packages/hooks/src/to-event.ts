import {
  parseAgentEvent,
  PERMISSION_MODES,
  type AgentEvent,
  type PermissionMode,
  type RunsIn,
  type WorkKind,
  type WorkUsage,
} from "@parks-and-recs/core";
import { firstLinesOf, threadTitleOf } from "./first-lines.ts";
import { CLAUDE_CODE, type HookTable } from "./hook-mapping.ts";

export interface ReporterContext {
  /** The character for main sessions and for helpers that are not on the roster. */
  readonly defaultAgent: string;
  readonly rosterIds: ReadonlySet<string>;
  readonly now: Date;
  readonly newId: () => string;
  /** Returns the project folder's name for a working folder (never the path itself). */
  readonly projectFor: (cwd: string) => string;
  /** Where the session runs, when the environment says (see `runs-in.ts`). */
  readonly runsIn?: RunsIn | undefined;
  /** You switched on sharing the first words of your prompt (`OFFICE_SHARE_TOPIC=1`). Off by default. */
  readonly shareTopic?: boolean;
  /** The kind of work the session's branch names, when the reporter could read it (one-teammate-per-thread). */
  readonly kind?: WorkKind | undefined;
  /** The feature (branch topic) the session works on, when the reporter could read it (work-pipeline). */
  readonly feature?: string | undefined;
  /** The name of the session's branch, when the reporter could read it (fix-thread-names-and-status). */
  readonly branch?: string | undefined;
  /** The pull request the session just opened, as owner/repo#number (show-me-opens-pr-or-thread). */
  readonly pullRequest?: string | undefined;
  /** The log's token totals, numbers only, for the hooks that end a turn, a helper or a session (show-work-tokens). */
  readonly usage?: WorkUsage | undefined;
  /**
   * The session's first message, read from its log, for a note that is not the first prompt itself (find-thread-role-reliably).
   * Only the role and feature it names are kept.
   */
  readonly firstMessage?: string | undefined;
  /** The thread's name from its session log, the last source of a title (show-real-thread-titles). */
  readonly logTitle?: string | undefined;
}

/** The topic is the first words of a prompt: one line, at most 60 characters. */
const TOPIC_LENGTH = 60;

/** The first words of a prompt as one line, or nothing. Secret-looking text is dropped later by the rules. */
export function topicOf(prompt: string | undefined): string | undefined {
  if (prompt === undefined) return undefined;
  const line = prompt.replace(/\s+/g, " ").trim().slice(0, TOPIC_LENGTH).trim();
  return line.length > 0 ? line : undefined;
}

const MAX_ID_LENGTH = 128;

/** Turns any text into a safe id (letters, digits, . _ : -), or undefined if nothing is left. */
export function toId(raw: string): string | undefined {
  const cleaned = raw.replace(/[^A-Za-z0-9._:-]/g, "-").slice(0, MAX_ID_LENGTH);
  return cleaned.length > 0 ? cleaned : undefined;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, "0");

/**
 * "2026-12-04T08:00:00.250-07:00": the computer's local time with its offset (project rule: local time), to the
 * thousandth of a second so notes sent close together keep their order (cloud-status-in-real-time).
 */
export function localIsoWithOffset(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  return (
    `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

const textField = (payload: Record<string, unknown>, key: string): string | undefined => {
  // eslint-disable-next-line security/detect-object-injection -- key is one of our fixed field names
  const value = payload[key];
  return typeof value === "string" ? value : undefined;
};

/**
 * Builds the activity note for one hook call. It reads ONLY session_id, cwd, tool_name, agent_type,
 * permission_mode, model and session_title, plus the prompt's first words when you switched the topic on, the role
 * and feature a first message names on its two labelled lines (matched values only), and the
 * token totals the reporter counted from the session's log (numbers only), and the pull request a finished command
 * opened (as owner/repo#number, read by `pullRequestOpened`, never the output itself).
 * Commands, file contents, replies and paths are never touched (allow-list, not pass-through).
 * Returns null when there is nothing safe and valid to send.
 */
export function toEvent(
  hookName: string,
  payload: unknown,
  context: ReporterContext,
  table: HookTable = CLAUDE_CODE,
): AgentEvent | null {
  const type = new Map(Object.entries(table.events)).get(hookName);
  if (type === undefined || typeof payload !== "object" || payload === null) return null;
  const fields = payload as Record<string, unknown>;

  const sessionId = toId(textField(fields, "session_id") ?? "");
  const cwd = textField(fields, "cwd");
  if (sessionId === undefined || cwd === undefined) return null;

  // A roster helper's own work shows as that character; a hand-off shows on the one who handed off and
  // names the helper instead. A note is a helper's only when Claude Code also gives the helper's own id
  // (`agent_id`): a thread started as a team role carries `agent_type` alone and is the thread's own work.
  const helper = textField(fields, "agent_type");
  const onRoster = table.rosterHelpers && helper !== undefined && context.rosterIds.has(helper);
  const isHelperNote = (textField(fields, "agent_id") ?? "") !== "";
  const helperOnRoster = onRoster && isHelperNote ? helper : undefined;
  // The role label of a thread that runs as a team role, used when its first message states no role.
  const roleLabel = onRoster && !isHelperNote ? helper : undefined;
  const isHandoff = table.handoffs.has(hookName);
  const tool = toId(textField(fields, "tool_name") ?? "");
  const permissionMode = toPermissionMode(textField(fields, "permission_mode"));
  const toolIsPlainName = tool !== undefined && tool === textField(fields, "tool_name");
  // The two labelled lines a thread's first message starts with, from a prompt only, and only for Claude Code (a
  // Codex prompt is never read). Only the matched values are kept; the message itself is dropped here.
  // A later note reads the first message from the log instead, when the reporter passes it in; the prompt wins.
  const message = hookName === "UserPromptSubmit" ? textField(fields, "prompt") : context.firstMessage;
  const lines =
    table.topics && helperOnRoster === undefined && message !== undefined ? firstLinesOf(message) : {};
  // Soft facts: the rules in core drop any that are not in the expected shape.
  const facts = {
    model: textField(fields, "model"),
    sessionName:
      textField(fields, "session_title") ??
      (table.topics && helperOnRoster === undefined ? threadTitleOf(message) : undefined) ??
      (helperOnRoster === undefined ? context.logTitle : undefined),
    runsIn: context.runsIn,
    // Only a main session's work is seated by kind; a helper on the roster already is a teammate.
    workKind: helperOnRoster === undefined ? context.kind : undefined,
    // The branch's topic first; the first message's line when the branch has none (a cloud thread's does not).
    feature: helperOnRoster === undefined ? (context.feature ?? lines.feature) : undefined,
    branch: helperOnRoster === undefined ? context.branch : undefined,
    role: lines.role ?? roleLabel,
    projectName: helperOnRoster === undefined ? lines.project : undefined,
    agentName: helperOnRoster === undefined ? lines.agent : undefined,
    agentVersion: helperOnRoster === undefined ? lines.agentVersion : undefined,
    topic:
      table.topics && context.shareTopic === true && hookName === "UserPromptSubmit"
        ? topicOf(textField(fields, "prompt"))
        : undefined,
    pullRequest: context.pullRequest,
    usage: context.usage,
  };

  const result = parseAgentEvent({
    eventId: context.newId(),
    agentId: !isHandoff && helperOnRoster !== undefined ? helperOnRoster : context.defaultAgent,
    sessionId,
    project: toId(context.projectFor(cwd)) ?? "unknown",
    type,
    occurredAt: localIsoWithOffset(context.now),
    source: table.source,
    ...(toolIsPlainName ? { tool } : {}),
    ...(permissionMode === undefined ? {} : { permissionMode }),
    ...(isHandoff && helperOnRoster !== undefined ? { helper: helperOnRoster } : {}),
    ...Object.fromEntries(Object.entries(facts).filter(([, value]) => value !== undefined)),
  });
  return result.ok ? result.event : null;
}

/** The mode if it is one Claude Code is known to send; anything else is left out, not guessed. */
function toPermissionMode(raw: string | undefined): PermissionMode | undefined {
  return PERMISSION_MODES.find((mode) => mode === raw);
}
