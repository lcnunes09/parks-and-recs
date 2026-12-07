/**
 * What `parks-update` runs after the project is pulled (one-step-update): the release update, then the relay and
 * cloud reporter, then a restart when the update did not already restart the office.
 *
 * The cloud steps run even when the update failed, because they depend on the project folder, not on the installed
 * release. The restart happens only after an "up to date" update: a new release restarts the office itself.
 */
export interface EverythingSteps {
  update(): Promise<{ status: string }>;
  syncCloud(): Promise<void>;
  restart(): Promise<{ status: string }>;
  log(message: string): void;
}

export async function updateEverything(steps: EverythingSteps): Promise<{ status: string }> {
  let result: { status: string };
  try {
    result = await steps.update();
  } catch (error) {
    // A failed step prints one plain line (for example GitHub's rate limit), not a stack trace.
    steps.log(error instanceof Error ? error.message : String(error));
    result = { status: "failed" };
  }
  await steps.syncCloud();
  return result.status === "up_to_date" ? steps.restart() : result;
}
