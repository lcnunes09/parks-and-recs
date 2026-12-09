import { unavailable } from "../relay/backoff.ts";
import type { RelaySettings } from "../relay/relay-collector.ts";

/** Asks the relay for requests to join after `after` (the read key). Rejects when it cannot be reached. */
export function fetchJoinsFromRelay(
  settings: RelaySettings,
  timeoutMs = 5_000,
): (after: number) => Promise<unknown> {
  return async (after) => {
    const response = await fetch(`${settings.url}/join?after=${String(after)}`, {
      headers: { authorization: `Bearer ${settings.readKey}` },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw unavailable(response);
    return (await response.json()) as unknown;
  };
}

/** Sends the owner's answer to one request, with the computer key (the only key that may answer). */
export function answerJoinOnRelay(
  settings: RelaySettings,
  computerKey: string,
  timeoutMs = 5_000,
): (id: string, body: { status: "approved"; sealed: string } | { status: "refused" }) => Promise<void> {
  return async (id, body) => {
    const response = await fetch(`${settings.url}/join/${id}`, {
      method: "PUT",
      headers: { authorization: `Bearer ${computerKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw unavailable(response);
  };
}
