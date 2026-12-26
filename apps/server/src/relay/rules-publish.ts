import { execFile } from "node:child_process";
import { join } from "node:path";

/*
 * Starts the small command that puts the owner's signed rules on the relay (change `projects-fetch-rules-themselves`):
 * at start and whenever the shared library address changes, so projects never read a stale address. It starts the
 * command that `parks-update` also runs, so there is one way to publish. Asks that arrive while one is running fold
 * into a single follow-up run. Never throws, prints nothing and never holds the office up.
 */

const TIMEOUT_MS = 30_000;

export interface RulesPublishRunnerDeps {
  /** Runs the publish command and resolves when it ends; may reject. */
  readonly execute: () => Promise<void>;
}

export function createRulesPublishRunner(deps: RulesPublishRunnerDeps): { run(): Promise<void> } {
  let running: Promise<void> | undefined;
  const state = { again: false, asked: () => state.again };
  const loop = async (): Promise<void> => {
    do {
      state.again = false;
      try {
        await deps.execute();
      } catch {
        // A failed publish is retried at the next start or update; the office goes on.
      }
    } while (state.asked());
    running = undefined;
  };
  return {
    run: () => {
      if (running !== undefined) {
        state.again = true;
        return running;
      }
      running = loop();
      return running;
    },
  };
}

/** The real command: the same file `parks-update` runs, started with the same Node that runs the office. */
export function realExecute(officeRoot: string): () => Promise<void> {
  const cli = join(officeRoot, "packages", "hooks", "src", "publish-rules-cli.ts");
  return () =>
    new Promise<void>((resolve) => {
      execFile(process.execPath, [cli], { timeout: TIMEOUT_MS, windowsHide: true }, () => {
        resolve();
      });
    });
}
