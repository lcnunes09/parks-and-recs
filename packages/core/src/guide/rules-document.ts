import { looksLikeSecret } from "../events/secret-detector.ts";

/*
 * The signed rules document (change `projects-fetch-rules-themselves`, decision 2): the owner's rules list, the guide
 * number and the library address as one JSON text. The office signs this exact text and the reporter's `rules`
 * command checks it. Pure: building and reading apply the same bounds, so what is signed is always what is accepted.
 */

export const MAX_RULE_LINES = 24;
export const MAX_RULE_CHARS = 1_200;
export const MAX_RULES_BYTES = 8 * 1_024;
const MAX_LIBRARY_CHARS = 200;
const MAX_NUMBER = 1_000_000;
const LIBRARY_ADDRESS = /^https:\/\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+$/;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export interface RulesFields {
  /** Rises by one on every change of text; also the downgrade counter. */
  readonly n: number;
  /** The guide version the rules stand for. */
  readonly guide: number;
  readonly signedAt: string;
  readonly rules: readonly string[];
  /** The owner's agent library address, or null when there is no shared library. */
  readonly library: string | null;
}

export interface RulesDocument extends RulesFields {
  readonly v: 1;
}

export type BuiltRules =
  { readonly ok: true; readonly text: string } | { readonly ok: false; readonly reason: string };

const REFUSED = {
  number: "The rules number must be a whole number.",
  time: "The signing time is not valid.",
  count: "There are too many or too few rules.",
  line: "A rule is too long or holds a character that is not allowed.",
  secret: "A rule looks like a secret.",
  size: "The rules are too big.",
  library: "The library address is not valid.",
} as const;

const wholeNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_NUMBER;

/** The reason this document is not acceptable, or undefined. Fixed words only: the text itself is never repeated. */
function problem(fields: RulesFields): string | undefined {
  if (!wholeNumber(fields.n) || !wholeNumber(fields.guide)) return REFUSED.number;
  if (typeof fields.signedAt !== "string" || !ISO_TIME.test(fields.signedAt)) return REFUSED.time;
  if (!Array.isArray(fields.rules) || fields.rules.length < 1 || fields.rules.length > MAX_RULE_LINES) {
    return REFUSED.count;
  }
  for (const rule of fields.rules) {
    if (typeof rule !== "string" || rule.length === 0 || rule.length > MAX_RULE_CHARS || CONTROL.test(rule)) {
      return REFUSED.line;
    }
    if (looksLikeSecret(rule)) return REFUSED.secret;
  }
  const { library } = fields;
  if (
    library !== null &&
    (typeof library !== "string" || library.length > MAX_LIBRARY_CHARS || !LIBRARY_ADDRESS.test(library))
  ) {
    return REFUSED.library;
  }
  return undefined;
}

/** Makes the text to sign, or says in fixed words why not. Nothing is made for a document over any bound. */
export function buildRulesDocument(fields: RulesFields): BuiltRules {
  const wrong = problem(fields);
  if (wrong !== undefined) return { ok: false, reason: wrong };
  const text = JSON.stringify({
    v: 1,
    n: fields.n,
    guide: fields.guide,
    signedAt: fields.signedAt,
    rules: [...fields.rules],
    library: fields.library,
  });
  if (new TextEncoder().encode(text).length >= MAX_RULES_BYTES) return { ok: false, reason: REFUSED.size };
  return { ok: true, text };
}

/** Reads a document's text, or undefined when it is not exactly what this version understands. */
export function readRulesDocument(text: string): RulesDocument | undefined {
  if (new TextEncoder().encode(text).length >= MAX_RULES_BYTES) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return undefined;
  const record = parsed as Record<string, unknown>;
  const keys = Object.keys(record).sort().join(",");
  if (keys !== "guide,library,n,rules,signedAt,v" || record.v !== 1) return undefined;
  const fields = {
    n: record.n,
    guide: record.guide,
    signedAt: record.signedAt,
    rules: record.rules,
    library: record.library,
  } as RulesFields;
  if (problem(fields) !== undefined) return undefined;
  return { v: 1, ...fields, rules: [...fields.rules] };
}
