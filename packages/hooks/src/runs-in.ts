import type { RunsIn } from "@parks-and-recs/core";

/**
 * Where Claude Code's session runs, read from the environment it gives its hooks. Checked 2026-12-05 against
 * https://code.claude.com/docs/en/env-vars:
 * - `CLAUDE_CODE_REMOTE` is "true" in a cloud session (documented).
 * - `CLAUDE_CODE_BRIDGE_SESSION_ID` is set while Remote Control is connected (documented).
 * - `CLAUDE_CODE_ENTRYPOINT` is NOT documented, so it is read best effort: if Claude Code renames or drops it,
 *   the place is simply left out.
 * Anything unknown is left out, never guessed.
 */
const ENTRYPOINTS: ReadonlyMap<string, RunsIn> = new Map([
  ["cli", "terminal"],
  ["claude-desktop", "desktop"],
  ["claude-vscode", "editor"],
  ["claude-jetbrains", "editor"],
]);

export function runsInFrom(env: NodeJS.ProcessEnv): RunsIn | undefined {
  if (env.CLAUDE_CODE_REMOTE === "true") return "cloud";
  if (env.CLAUDE_CODE_BRIDGE_SESSION_ID !== undefined && env.CLAUDE_CODE_BRIDGE_SESSION_ID !== "") {
    return "remote-control";
  }
  return ENTRYPOINTS.get(env.CLAUDE_CODE_ENTRYPOINT ?? "");
}
