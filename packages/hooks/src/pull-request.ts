/**
 * The pull request a session just opened (spec: show-me-opens-pr-or-thread, Which pull request).
 *
 * Only a finished shell command that creates a pull request is looked at (`gh pr create`, or `gh api` posting to
 * a repository's `pulls` endpoint; a list read is ignored), and only for an address in exactly GitHub's pull request shape. What leaves is
 * "owner/repo#number": the rest of the output is never kept or sent, and the office rebuilds the address itself.
 */

const GH_PR_CREATE = /\bgh\s+pr\s+create\b/;

const API_PULLS_ENDPOINT = /\bgh\s+api\b[^\n]*\brepos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pulls(?=[\s"']|$)/;

/** gh api writes when told to POST, or when it is given fields or an input body (it then defaults to POST). */
const API_WRITES = /(?:-X|--method)[\s=]*POST\b|\s(?:-f|-F|--field|--raw-field|--input)\b/i;
const API_READS = /(?:-X|--method)[\s=]*(?:GET|HEAD)\b/i;

/** Only a command that creates a pull request counts; a read of someone's pull request list never does. */
function createsAPullRequest(command: string): boolean {
  if (GH_PR_CREATE.test(command)) return true;
  return API_PULLS_ENDPOINT.test(command) && API_WRITES.test(command) && !API_READS.test(command);
}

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
  if (typeof command !== "string" || !createsAPullRequest(command)) return undefined;
  const last = [...outputOf(fields.tool_response).matchAll(PULL_REQUEST_ADDRESS)].at(-1);
  return last === undefined ? undefined : `${last[1] ?? ""}/${last[2] ?? ""}#${last[3] ?? ""}`;
}
