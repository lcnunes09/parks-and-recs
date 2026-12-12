import { isDeviceName, isStartCode, isThreadId } from "@parks-and-recs/core";

/** Where a cloud request came from, as far as a cloud session can know. */
export interface CloudOrigin {
  /** The name you gave the environment in its settings (OFFICE_ENVIRONMENT), such as "Default". */
  readonly cloudEnv?: string;
  /** Claude Code's start code, such as "remote_projects" for a Claude project thread. */
  readonly startedFrom?: string;
  /** The id of the Claude cloud thread this session runs in, so the office can link to it. */
  readonly threadId?: string;
  /** "chat" for the project's own chat; a work thread started from it is a child session and is not one. */
  readonly sessionKind?: "chat";
}

/**
 * Reads where a cloud session came from. Checked 2026-12-05: Claude's cloud gives a session no environment name
 * and no device, so the name is one you set; `CLAUDE_CODE_ENTRYPOINT` and `CLAUDE_CODE_REMOTE_SESSION_ID` are not documented, so they are read best effort.
 * Each value passes the same rule the office uses, here at the source, so nothing else ever leaves the session.
 */
export function cloudOriginFrom(env: NodeJS.ProcessEnv): CloudOrigin {
  const name = env.OFFICE_ENVIRONMENT;
  const code = env.CLAUDE_CODE_ENTRYPOINT;
  const thread = env.CLAUDE_CODE_REMOTE_SESSION_ID;
  return {
    ...(name !== undefined && isDeviceName(name) ? { cloudEnv: name } : {}),
    ...(code !== undefined && isStartCode(code) ? { startedFrom: code } : {}),
    ...(thread !== undefined && isThreadId(thread) ? { threadId: thread } : {}),
    ...(isProjectChat(env) ? { sessionKind: "chat" as const } : {}),
  };
}

/**
 * Whether this cloud session is the project's own chat (fix-thread-names-and-status): started from a project, in the
 * cloud, and not a child session. Work threads the chat starts run as child sessions. Read best effort, like the
 * rest of this file: a wrong "no" only leaves the chat looking like a thread with no role, as before.
 */
function isProjectChat(env: NodeJS.ProcessEnv): boolean {
  return (
    env.CLAUDE_CODE_REMOTE === "true" &&
    env.CLAUDE_CODE_ENTRYPOINT === "remote_projects" &&
    env.CLAUDE_CODE_CHILD_SESSION !== "1"
  );
}
