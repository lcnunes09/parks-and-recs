import { GUIDE_VERSION, STANDING_RULES } from "@parks-and-recs/core";
import { publishRules, type RelayRead, type RulesRelay } from "./publish-rules.ts";

/** The address of the relay (https, no trailing slash). */
export interface RelaySettings {
  readonly url: string;
}
type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/*
 * Keeps the owner's signed rules on the relay (change `projects-fetch-rules-themselves`, decision 4). Run by a small
 * command the office and `parks-update` start (publish-rules-cli.ts); it calls out and opens no port. The text is only ever the office's single list of standing rules, the guide number and the
 * library address, never anything a thread, note or chat said. Publishing is idempotent (the number moves only when
 * the text changed), so it is safe to call at start and whenever the library address changes.
 */

const TIMEOUT_MS = 5_000;

/** The relay calls for the rules route, with one request each, no redirect and a time limit. Never throws. */
export function relayRulesCalls(settings: RelaySettings, doFetch: Fetcher = fetch): RulesRelay {
  const ask = async (path: string, init: RequestInit): Promise<Response | undefined> => {
    try {
      return await doFetch(`${settings.url}${path}`, {
        ...init,
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return undefined;
    }
  };
  return {
    get: async (path, key): Promise<RelayRead> => {
      const response = await ask(path, { headers: { authorization: `Bearer ${key}` } });
      if (response === undefined) return { status: 0 };
      return response.ok
        ? { status: response.status, body: await response.text() }
        : { status: response.status };
    },
    put: async (path, body, key) =>
      (await ask(path, { method: "PUT", headers: { authorization: `Bearer ${key}` }, body }))?.status ?? 0,
  };
}

export type RulesPublishOutcome = "published" | "unchanged" | "unreachable" | "refused";

export interface RulesPublisherDeps {
  readonly calls: RulesRelay;
  readonly computerKey: string;
  /** Where the signing key and the last number published live (the office folder). */
  readonly keyFolder: string;
  readonly now: () => Date;
}

export function createRulesPublisher(deps: RulesPublisherDeps): {
  publish(libraryAddress: string | null | undefined): Promise<RulesPublishOutcome>;
} {
  let chain: Promise<unknown> = Promise.resolve();
  const once = async (libraryAddress: string | null | undefined): Promise<RulesPublishOutcome> => {
    try {
      const result = await publishRules({
        keyFolder: deps.keyFolder,
        computerKey: deps.computerKey,
        relay: deps.calls,
        rules: STANDING_RULES,
        guide: GUIDE_VERSION,
        library: libraryAddress,
        now: deps.now,
      });
      if (!result.ok) return "refused";
      return result.unchanged ? "unchanged" : "published";
    } catch (error) {
      return error instanceof Error && /could not be reached/.test(error.message) ? "unreachable" : "refused";
    }
  };
  return {
    // One at a time: a second call waits for the first, then finds nothing left to change.
    publish: (libraryAddress) => {
      const next = chain.then(() => once(libraryAddress));
      chain = next;
      return next;
    },
  };
}
