import { statusWith, type AutoState, type RoundOutcome } from "./auto-update.ts";
import type { UpdateFacts, UpdateStatus } from "./update-status.ts";

/*
 * One update check, start to finish (automatic-updates): read the facts, write the status the office shows, and, only
 * when automatic updates are on and something waits, run one apply round and write the status again. With auto off
 * it changes nothing and only reports. The pieces come in as ports so this order is tested without a computer.
 */
export interface CheckPorts {
  readonly facts: { gather(): Promise<UpdateFacts> };
  readonly state: { read(): Promise<AutoState> };
  readonly status: { write(status: UpdateStatus): Promise<void> };
  readonly round: (options: { restartNow: boolean }) => Promise<RoundOutcome>;
}

export async function runCheck(
  ports: CheckPorts,
  options: { restartNow?: boolean } = {},
): Promise<UpdateStatus> {
  const state = await ports.state.read();
  const before = await ports.facts.gather();
  await ports.status.write(statusWith(before, state));
  if (!state.on || before.checkFailed) return statusWith(before, state);

  const waiting =
    (before.codeBehind ?? 0) > 0 ||
    before.releaseBehind === true ||
    before.relayBehind === true ||
    before.reporterBehind === true ||
    state.restartWaitingSince !== undefined;
  if (!waiting) return statusWith(before, state);

  // Tell the office an update is running while it runs, then look again so the status shows how it ended.
  await ports.status.write({
    ...statusWith(before, state),
    state: "updating",
    headline: "Updating now. Nothing for you to do.",
  });
  await ports.round({ restartNow: options.restartNow === true });
  const [after, newState] = await Promise.all([ports.facts.gather(), ports.state.read()]);
  const final = statusWith(after, newState);
  await ports.status.write(final);
  return final;
}

/** What turning automatic updates on or off says, in plain words: what it will do by itself and what it never will. */
export function autoUpdateMessage(on: boolean): string {
  return on
    ? [
        "Automatic updates are on for this computer.",
        "By itself it will: bring in merged changes, install the project's packages, put the relay and the cloud reporter online, and switch to a new release at a quiet moment.",
        "It will never: publish a release, touch a project folder that is not a clean main, change your Cloudflare plan or settings, or restart while an approval is waiting for you.",
        "To turn it off again: npm run office:auto-update off",
      ].join("\n")
    : "Automatic updates are off. The office still checks and tells you what is waiting; it changes nothing by itself.";
}
