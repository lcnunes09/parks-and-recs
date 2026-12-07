import type { RelaySettings } from "./relay-collector.ts";

/** The relay makes the seed from letters, numbers, dashes and underscores; anything else is not a seed. */
const SEED = /^[\w-]{1,64}$/;

/**
 * Asks the relay for the seed every computer plays the day from (continuous-office). Read key only, and it gives
 * up after a few seconds. It fails (never guesses) on a refusal, a broken relay or an answer that is not a seed,
 * because a wrong seed would quietly split the day between computers.
 */
export function fetchSeedFromRelay(settings: RelaySettings, timeoutMs = 5_000): () => Promise<string> {
  return async () => {
    const response = await fetch(`${settings.url}/seed`, {
      headers: { authorization: `Bearer ${settings.readKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`relay answered ${String(response.status)}`);
    const body = (await response.json()) as { seed?: unknown };
    if (typeof body.seed !== "string" || !SEED.test(body.seed)) throw new Error("relay sent no usable seed");
    return body.seed;
  };
}

export interface SharedSeedDeps {
  readonly fetchSeed: () => Promise<string>;
  /** Used when the relay cannot say: this computer's own seed, as before sharing. */
  readonly fallback: string;
  readonly say: (line: string) => void;
}

/**
 * The seed for this office's days when it shares with other computers. If the relay cannot be reached at start,
 * the office carries on with its own seed instead of failing, and says that the day may differ until a restart.
 */
export async function sharedLifeSeed(deps: SharedSeedDeps): Promise<string> {
  try {
    return await deps.fetchSeed();
  } catch {
    deps.say(
      "Could not get the shared day from your relay, so this computer plays its own day until you restart the office.",
    );
    return deps.fallback;
  }
}
