import { isDeviceName, isStartCode, isThreadId } from "@parks-and-recs/core";

/** Where a cloud request came from, as far as a cloud session can know. */
export interface CloudOrigin {
  /** The name you gave the environment in its settings (OFFICE_ENVIRONMENT), such as "Default". */
  readonly cloudEnv?: string;
  /** Claude Code's start code, such as "remote_projects" for a Claude project thread. */
  readonly startedFrom?: string;
  /** The id of the Claude cloud thread this session runs in, so the office can link to it. */
  readonly threadId?: string;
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
  };
}
