import { readRulesDocument } from "@parks-and-recs/core";
import { loadOrCreateSigningKey } from "./reporter-signing.ts";
import { signRules } from "./rules-signing.ts";

/*
 * Putting the owner's signed rules online (change `projects-fetch-rules-themselves`, decision 4). The text comes only
 * from the list the caller passes (the office's single list of standing rules, the guide number and the library
 * address), never from a note, chat or thread. The number rises by one only when the text changed, so a reader never
 * fetches for nothing. Relay calls come in through a small interface so this is tested without a network.
 */

export interface RulesRelay {
  /** Reads text with a key; undefined when there is nothing (404) or the relay cannot be reached. */
  get(path: string, key: string): Promise<string | undefined>;
  /** Puts text with the owner's computer key; answers the status. */
  put(path: string, body: string, key: string): Promise<number>;
}

export interface PublishRulesInput {
  readonly keyFolder: string;
  readonly computerKey: string;
  readonly relay: RulesRelay;
  readonly rules: readonly string[];
  readonly guide: number;
  readonly library: string | null;
  readonly now: () => Date;
}

export type PublishedRules =
  | { readonly ok: true; readonly n: number; readonly unchanged: boolean }
  | { readonly ok: false; readonly reason: string };

const PATH = "/rules/current";

/** The document online now, or undefined when there is none or it cannot be read. */
async function onlineDocument(input: PublishRulesInput) {
  const body = await input.relay.get(PATH, input.computerKey);
  if (body === undefined) return undefined;
  try {
    const { manifest } = JSON.parse(body) as { manifest?: unknown };
    return typeof manifest === "string" ? readRulesDocument(manifest) : undefined;
  } catch {
    return undefined;
  }
}

const sameText = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((line, index) => line === b.at(index));

export async function publishRules(input: PublishRulesInput): Promise<PublishedRules> {
  const online = await onlineDocument(input);
  if (
    online !== undefined &&
    online.guide === input.guide &&
    online.library === input.library &&
    sameText(online.rules, input.rules)
  ) {
    return { ok: true, n: online.n, unchanged: true };
  }
  const n = (online?.n ?? 0) + 1;
  const signed = signRules(loadOrCreateSigningKey(input.keyFolder), {
    n,
    guide: input.guide,
    signedAt: input.now().toISOString(),
    rules: input.rules,
    library: input.library,
  });
  if (!signed.ok) return signed;
  const status = await input.relay.put(PATH, JSON.stringify(signed.note), input.computerKey);
  if (status !== 201) throw new Error(`The relay did not take the rules (it answered ${String(status)}).`);
  return { ok: true, n, unchanged: false };
}
