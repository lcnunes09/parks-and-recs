import { execFile } from "node:child_process";
import { REPO_NAME } from "./github-port.ts";

/** One run of the owner's own `gh` tool. Arguments only (never a shell line); `input` goes to its standard input. */
export type GhRun = (
  args: readonly string[],
  input: string,
) => Promise<{ readonly code: number; readonly stdout: string; readonly stderr: string }>;

/** What making or removing the rule came to. A closed list: nothing gh said is ever kept or shown. */
export type RuleResult =
  | { readonly kind: "created"; readonly ruleId: number }
  | { readonly kind: "no-sign-in" }
  | { readonly kind: "no-rights" }
  | { readonly kind: "plan-limit" }
  | { readonly kind: "failed" };

/**
 * The one rule the office ever creates: a pull request is required on the default branch and nobody (no person,
 * no App) is on the skip list. Zero approvals are required, so the owner can merge her own pull requests.
 * Fixed text: nothing a thread or a note wrote can reach it.
 */
export function mainLineRuleBody() {
  return {
    name: "Main line needs a pull request",
    target: "branch" as const,
    enforcement: "active" as const,
    bypass_actors: [] as never[],
    conditions: { ref_name: { include: ["~DEFAULT_BRANCH"], exclude: [] as string[] } },
    rules: [
      {
        type: "pull_request" as const,
        parameters: {
          required_approving_review_count: 0,
          dismiss_stale_reviews_on_push: false,
          require_code_owner_review: false,
          require_last_push_approval: false,
          required_review_thread_resolution: false,
        },
      },
    ],
  };
}

/** The real `gh`, started without a shell. Anything wrong with starting it reads as a rejection. */
export const realGh: GhRun = (args, input) =>
  new Promise((resolve, reject) => {
    const child = execFile(
      "gh",
      [...args],
      {
        timeout: 30_000,
        maxBuffer: 1_000_000,
        env: { ...process.env, GH_PROMPT_DISABLED: "1", NO_COLOR: "1" },
      },
      (error, stdout, stderr) => {
        if (error !== null && typeof error.code !== "number") {
          reject(new Error("gh could not be started"));
          return;
        }
        resolve({ code: typeof error?.code === "number" ? error.code : 0, stdout, stderr });
      },
    );
    child.stdin?.end(input);
  });

/** Puts gh's complaint into one of the closed words. The text itself is dropped. */
function classify(stderr: string, code: number): Exclude<RuleResult, { kind: "created" }> {
  if (code === 4 || /gh auth login|not logged in|authentication/i.test(stderr)) return { kind: "no-sign-in" };
  if (/upgrade to github|make this repository public|not available for private/i.test(stderr))
    return { kind: "plan-limit" };
  if (/HTTP 40[134]|must have admin|not found|resource not accessible/i.test(stderr))
    return { kind: "no-rights" };
  return { kind: "failed" };
}

/** Creates the rule with the owner's own sign-in. Never edits a rule that exists: it only ever creates. */
export async function createMainLineRule(repo: string, run: GhRun = realGh): Promise<RuleResult> {
  if (!REPO_NAME.test(repo)) return { kind: "failed" };
  let answer;
  try {
    answer = await run(
      ["api", "-X", "POST", `repos/${repo}/rulesets`, "--input", "-"],
      JSON.stringify(mainLineRuleBody()),
    );
  } catch {
    return { kind: "no-sign-in" };
  }
  if (answer.code !== 0) return classify(answer.stderr, answer.code);
  try {
    const id = (JSON.parse(answer.stdout) as { id?: unknown }).id;
    return typeof id === "number" && Number.isSafeInteger(id) && id > 0
      ? { kind: "created", ruleId: id }
      : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
