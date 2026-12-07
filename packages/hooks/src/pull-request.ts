/**
 * The pull request a session just opened (spec: show-me-opens-pr-or-thread, Which pull request).
 *
 * Only a finished shell command that creates a pull request is looked at (`gh pr create`, or `gh api` posting to
 * a repository's `pulls` endpoint), and only for an address in exactly GitHub's pull request shape. What leaves is
 * "owner/repo#number": the rest of the output is never kept or sent, and the office rebuilds the address itself.
 */

const CREATES_A_PULL_REQUEST =
  /\bgh\s+pr\s+create\b|\bgh\s+api\b[^\n]*\brepos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pulls(?=[\s"']|$)/;

const PULL_REQUEST_ADDRESS =
  /https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_.-]{1,100})\/pull\/([1-9][0-9]{0,6})(?![0-9])/g;

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;

/** The command's printed output, whether Claude Code sent it as text or as an object with stdout. */
function outputOf(response: unknown): string {
  if (typeof response === "string") return response;
  const stdout = asRecord(response)?.stdout;
  return typeof stdout === "string" ? stdout : "";
}

/** "owner/repo#number" for the pull request a finished command opened, or undefined. Never throws. */
export function pullRequestOpened(hookName: string, payload: unknown): string | undefined {
  if (hookName !== "PostToolUse") return undefined;
  const fields = asRecord(payload);
  if (fields?.tool_name !== "Bash") return undefined;
  const command = asRecord(fields.tool_input)?.command;
  if (typeof command !== "string" || !CREATES_A_PULL_REQUEST.test(command)) return undefined;
  const last = [...outputOf(fields.tool_response).matchAll(PULL_REQUEST_ADDRESS)].at(-1);
  return last === undefined ? undefined : `${last[1] ?? ""}/${last[2] ?? ""}#${last[3] ?? ""}`;
}
