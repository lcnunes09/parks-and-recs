/**
 * Key checks for the relay. Both sides are hashed first, so the comparison always walks 32 bytes, however
 * long or short the key someone tries: how long a check takes says nothing about the key (constant time).
 */
const digest = async (text: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

/** True only for the right key. An empty key never matches, so a relay without keys refuses everyone. */
export async function keyMatches(given: string, expected: string): Promise<boolean> {
  if (expected.length === 0) return false;
  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  let difference = 0;
  for (let i = 0; i < a.length; i += 1) difference |= (a.at(i) ?? 0) ^ (b.at(i) ?? 0);
  return difference === 0;
}

/** The key from an `Authorization: Bearer <key>` header, or "" when there is none. */
export function bearerKey(header: string | null): string {
  return header?.startsWith("Bearer ") === true ? header.slice("Bearer ".length) : "";
}
