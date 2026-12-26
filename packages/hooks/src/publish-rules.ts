import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readRulesDocument } from "@parks-and-recs/core";
import { loadOrCreateSigningKey } from "./reporter-signing.ts";
import { signRules } from "./rules-signing.ts";

/*
 * Putting the owner's signed rules online (change `projects-fetch-rules-themselves`, decision 4). The text comes only
 * from the list the caller passes (the office's single list of standing rules, the guide number and the library
 * address), never from a note, chat or thread. The number rises by one only when the text changed, so a reader never
 * fetches for nothing, and it never goes backwards: this computer keeps the last number it published, so an emptied
 * relay cannot make it start again at 1 (readers that hold a higher number would refuse such rules for good).
 * Relay calls come in through a small interface so this is tested without a network.
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   The kept number lives in the owner's own office folder, a path the caller passes in, never outside input. */

export interface RelayRead {
  /** The HTTP status, or 0 when the relay could not be reached. 404 means "nothing published yet". */
  readonly status: number;
  readonly body?: string;
}

export interface RulesRelay {
  /** Reads text with a key. */
  get(path: string, key: string): Promise<RelayRead>;
  /** Puts text with the owner's computer key; answers the status. */
  put(path: string, body: string, key: string): Promise<number>;
}

export interface PublishRulesInput {
  readonly keyFolder: string;
  readonly computerKey: string;
  readonly relay: RulesRelay;
  readonly rules: readonly string[];
  readonly guide: number;
  /** The address, or null for "there is none", or undefined for "unknown right now": keep the one online. */
  readonly library: string | null | undefined;
  readonly now: () => Date;
}

export type PublishedRules =
  | { readonly ok: true; readonly n: number; readonly unchanged: boolean }
  | { readonly ok: false; readonly reason: string };

const PATH = "/rules/current";
const KEPT_FILE = "rules-published.json";

/** The document online now: undefined when nothing is published (404); throws when the answer cannot be read. */
async function onlineDocument(input: PublishRulesInput) {
  const answer = await input.relay.get(PATH, input.computerKey);
  if (answer.status === 404) return undefined;
  if (answer.status !== 200 || answer.body === undefined) {
    throw new Error(`The relay could not be reached (it answered ${String(answer.status)}).`);
  }
  try {
    const { manifest } = JSON.parse(answer.body) as { manifest?: unknown };
    return typeof manifest === "string" ? readRulesDocument(manifest) : undefined;
  } catch {
    return undefined;
  }
}

/** The last number this computer published, or 0. */
function keptNumber(folder: string): number {
  try {
    const file = join(folder, KEPT_FILE);
    if (!existsSync(file)) return 0;
    const { n } = JSON.parse(readFileSync(file, "utf8")) as { n?: unknown };
    return typeof n === "number" && Number.isInteger(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

const sameText = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((line, index) => line === b.at(index));

export async function publishRules(input: PublishRulesInput): Promise<PublishedRules> {
  const online = await onlineDocument(input);
  // An address that could not be read is never read as "none": the one already online stays.
  const library = input.library === undefined ? (online?.library ?? null) : input.library;
  if (
    online !== undefined &&
    online.guide === input.guide &&
    online.library === library &&
    sameText(online.rules, input.rules)
  ) {
    return { ok: true, n: online.n, unchanged: true };
  }
  const n = Math.max(online?.n ?? 0, keptNumber(input.keyFolder)) + 1;
  const signed = signRules(loadOrCreateSigningKey(input.keyFolder), {
    n,
    guide: input.guide,
    signedAt: input.now().toISOString(),
    rules: input.rules,
    library,
  });
  if (!signed.ok) return signed;
  const status = await input.relay.put(PATH, JSON.stringify(signed.note), input.computerKey);
  if (status !== 201) throw new Error(`The relay did not take the rules (it answered ${String(status)}).`);
  writeFileSync(join(input.keyFolder, KEPT_FILE), JSON.stringify({ n }));
  return { ok: true, n, unchanged: false };
}
