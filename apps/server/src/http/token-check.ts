import { createHash, timingSafeEqual } from "node:crypto";

const digest = (text: string): Buffer => createHash("sha256").update(text, "utf8").digest();

/**
 * Compares a presented key with the real one in constant time, so an attacker cannot guess the key
 * character by character from how long the answer takes. Hashing first gives both sides the same
 * length, which timingSafeEqual requires, without revealing the real key's length.
 */
export function tokenMatches(presented: string | undefined, expected: string): boolean {
  if (presented === undefined) return false;
  return timingSafeEqual(digest(presented), digest(expected));
}

/** Reads "Bearer <token>" from an Authorization header. */
export function bearerToken(header: string | undefined): string | undefined {
  const match = /^Bearer (\S+)$/.exec(header ?? "");
  return match?.[1];
}
