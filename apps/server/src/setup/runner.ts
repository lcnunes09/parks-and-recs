import type { SetupContext, SetupStep, StepResult, StepStatus } from "./setup-system.ts";

export interface SetupOutcome {
  readonly results: readonly StepResult[];
  readonly failed?: { readonly step: string; readonly reason: string };
}

/**
 * Runs the steps in order. The first step that fails stops the run: what came before stays done, so running the
 * setup again carries on from there (every step checks before it changes anything).
 */
export async function runSetup(steps: readonly SetupStep[], context: SetupContext): Promise<SetupOutcome> {
  const results: StepResult[] = [];
  for (const step of steps) {
    try {
      results.push(...(await step.run(context)));
    } catch (error) {
      return {
        results,
        failed: { step: step.name, reason: error instanceof Error ? error.message : String(error) },
      };
    }
  }
  return { results };
}

const ASK_SKIPPED = "cd ~/dev/parks-and-recs && bash scripts/setup.sh --ask-skipped";

const GROUPS: readonly { readonly status: StepStatus; readonly title: string }[] = [
  { status: "done", title: "Done just now" },
  { status: "already", title: "Already set, nothing to do" },
  { status: "skipped", title: "Skipped, still missing" },
  { status: "needs_you", title: "Needs you" },
];

/** The closing report: the plain address (never the key), then what happened, step by step. */
export function formatReport(outcome: SetupOutcome, port: number): string {
  const lines: string[] = [];
  for (const { status, title } of GROUPS) {
    const matching = outcome.results.filter((result) => result.status === status);
    if (matching.length === 0) continue;
    lines.push(`${title}:`);
    for (const { name, note } of matching) lines.push(`  ${name}${note === undefined ? "" : `: ${note}`}`);
  }
  if (outcome.results.some((result) => result.status === "skipped"))
    lines.push(`To add what you skipped: ${ASK_SKIPPED}`);
  if (outcome.failed !== undefined) {
    lines.push(
      `Stopped at: ${outcome.failed.step} (${outcome.failed.reason})`,
      "Fix that, then run the setup again: it carries on from there.",
    );
  } else {
    lines.push(
      "",
      `Your office: http://localhost:${String(port)}/`,
      "New browser? Run parks-open (in a new terminal).",
    );
  }
  return lines.join("\n");
}

const STATUSES: ReadonlySet<string> = new Set<StepStatus>(["done", "already", "skipped", "needs_you"]);

/**
 * The starter script's own steps (git, the project, Node, libraries), handed over as `status|name|note` lines so
 * the one report covers everything. Lines that don't fit are dropped: this is display text only.
 */
export function starterResults(text: string | undefined): StepResult[] {
  const results: StepResult[] = [];
  for (const line of (text ?? "").split("\n")) {
    const [status = "", name = "", ...rest] = line.split("|");
    const note = rest.join("|");
    if (!STATUSES.has(status) || name === "") continue;
    results.push(
      note === "" ? { name, status: status as StepStatus } : { name, status: status as StepStatus, note },
    );
  }
  return results;
}
