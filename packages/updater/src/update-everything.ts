/**
 * What `parks-update` runs after the project is pulled (one-step-update): the release update, then the relay and
 * cloud reporter, then a restart when the update did not already restart the office.
 *
 * The cloud steps run even when the update failed, because they depend on the project folder, not on the installed
 * release. The restart happens only after an "up to date" update: a new release restarts the office itself.
 */
export interface EverythingSteps {
  update(): Promise<{ status: string }>;
  /** Puts back the Claude Code hooks a settings reset removed, where the owner connected before (connect-every-project). */
  repairConnection?(): Promise<void>;
  /** Writes the local helper files again from the agent library (shared-agent-library). Never blocks the next steps. */
  refreshHelpers?(): Promise<void>;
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
  // Only a previously approved connection is repaired; a problem here never blocks the cloud steps or the restart.
  try {
    await steps.repairConnection?.();
  } catch (error) {
    steps.log(
      `Could not check the Claude Code connection: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  try {
    await steps.refreshHelpers?.();
  } catch {
    steps.log("Could not refresh the helper files. Run parks-update again later.");
  }
  await steps.syncCloud();
  return result.status === "up_to_date" ? steps.restart() : result;
}
