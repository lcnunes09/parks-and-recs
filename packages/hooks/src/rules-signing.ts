import {
  buildRulesDocument,
  readRulesDocument,
  type RulesDocument,
  type RulesFields,
} from "@parks-and-recs/core";
import { signatureMatches, type SignedNote, type SigningKey } from "./reporter-signing.ts";

/*
 * Signing and checking the rules (change `projects-fetch-rules-themselves`, decisions 2 and 5). The same key and the
 * same note shape as the reporter's own signed note: the exact text that was signed travels with its signature, and a
 * reader checks that text as sent. Every check fails closed with one fixed reason and nothing here throws.
 */

export type SignedRules =
  { readonly ok: true; readonly note: SignedNote } | { readonly ok: false; readonly reason: string };

export type RulesVerdict =
  | { readonly ok: true; readonly document: RulesDocument }
  | { readonly ok: false; readonly reason: "signature" | "manifest" | "old" | "missing" };

/** Builds the document (refusing anything over a bound) and signs its exact text. */
export function signRules(key: SigningKey, fields: RulesFields): SignedRules {
  const built = buildRulesDocument(fields);
  if (!built.ok) return built;
  return { ok: true, note: { manifest: built.text, signature: key.sign(built.text) } };
}

/** Accepts a note only when the signature is genuine for the text as sent, the text is well formed, and n is newer. */
export function verifyRules(
  note: unknown,
  {
    publicKey,
    haveNumber,
    minimumGuide = 0,
  }: { publicKey: string; haveNumber: number; minimumGuide?: number },
): RulesVerdict {
  if (typeof note !== "object" || note === null) return { ok: false, reason: "missing" };
  const { manifest, signature } = note as Record<string, unknown>;
  if (typeof manifest !== "string" || typeof signature !== "string" || signature === "") {
    return { ok: false, reason: "missing" };
  }
  if (!signatureMatches(publicKey, manifest, signature)) return { ok: false, reason: "signature" };
  const document = readRulesDocument(manifest);
  if (document === undefined) return { ok: false, reason: "manifest" };
  // Older rules the owner signed once are refused even on a fresh computer that remembers no number.
  if (document.n <= haveNumber || document.guide < minimumGuide) return { ok: false, reason: "old" };
  return { ok: true, document };
}
