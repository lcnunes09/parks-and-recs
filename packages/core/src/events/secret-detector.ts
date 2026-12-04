/**
 * Spots text that looks like a credential, so it can be rejected before it is stored.
 *
 * Status labels are short, human-readable phrases, so a false positive only costs the label.
 * The patterns are an allow-list's safety net, not the main defence: unknown fields are
 * already dropped before this runs.
 */
const KNOWN_SECRET_PATTERNS: readonly RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{8,}/, // Anthropic / OpenAI style API keys
  /\bgh[pousr]_[A-Za-z0-9]{20,}/, // GitHub tokens
  /\bgithub_pat_[A-Za-z0-9_]{20,}/, // GitHub fine-grained tokens
  /\bAKIA[0-9A-Z]{16}\b/, // AWS access key ids
  /\bxox[abprs]-[A-Za-z0-9-]{10,}/, // Slack tokens
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, // PEM private keys
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\./, // JSON Web Tokens
];

/** Long unbroken runs of mixed letters and digits look like random tokens, not words. */
const LONG_TOKEN = /[A-Za-z0-9+/=_-]{24,}/g;

function looksRandom(token: string): boolean {
  return /[A-Za-z]/.test(token) && /[0-9]/.test(token);
}

export function looksLikeSecret(text: string): boolean {
  if (KNOWN_SECRET_PATTERNS.some((pattern) => pattern.test(text))) return true;
  return (text.match(LONG_TOKEN) ?? []).some(looksRandom);
}
