/**
 * The office code (join-with-office-code): one short piece of text that stands for one office. It carries the
 * relay's address and a join key, never a working key: the join key only lets a computer knock and read its own
 * answer. A few check characters at the end catch a typo or a half-copied code before anything is sent.
 *
 * The code is a secret. Nothing here logs or echoes it, and a refusal never repeats what was given.
 */

export const OFFICE_CODE_PREFIX = "office1";

const JOIN_KEY = /^[A-Za-z0-9_-]{43}$/;
const BODY = /^[A-Za-z0-9_-]+$/;
const CHECK_LENGTH = 4;

/** A join key is 32 random bytes in base64url (43 characters). */
export const isJoinKey = (value: string): boolean => JOIN_KEY.test(value);

export interface OfficeCodeParts {
  readonly relayUrl: string;
  readonly joinKey: string;
}

export type OfficeCodeResult = ({ readonly ok: true } & OfficeCodeParts) | { readonly ok: false };

const toBase64Url = (text: string): string =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const fromBase64Url = (text: string): string | undefined => {
  try {
    const padded = text.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    return undefined;
  }
};

/** Four letters or digits that depend on every character before them (a plain checksum: it only finds typos). */
function check(body: string): string {
  let a = 1;
  let b = 0;
  for (const char of body) {
    a = (a + char.charCodeAt(0)) % 65_521;
    b = (b + a) % 65_521;
  }
  const value = (b * 65_536 + a) >>> 0;
  return value.toString(36).padStart(7, "0").slice(-CHECK_LENGTH);
}

export function formatOfficeCode({ relayUrl, joinKey }: OfficeCodeParts): string {
  if (!/^https:\/\/[^\s/]+[^\s]*$/.test(relayUrl))
    throw new Error("The relay address must start with https://");
  if (!isJoinKey(joinKey)) throw new Error("The join key is not a join key");
  const body = toBase64Url(JSON.stringify({ r: relayUrl, j: joinKey }));
  return `${OFFICE_CODE_PREFIX}-${body}-${check(body)}`;
}

/** Reads a pasted code. Spaces and line breaks around it are ignored. A bad code gives no reason: it is never echoed. */
export function parseOfficeCode(pasted: string): OfficeCodeResult {
  const parts = pasted.trim().split("-");
  const [prefix, body, tail] = parts;
  if (parts.length !== 3 || prefix !== OFFICE_CODE_PREFIX || body === undefined || tail === undefined)
    return { ok: false };
  if (!BODY.test(body) || tail !== check(body)) return { ok: false };
  const json = fromBase64Url(body);
  if (json === undefined) return { ok: false };
  try {
    const { r, j } = JSON.parse(json) as Record<string, unknown>;
    if (typeof r !== "string" || typeof j !== "string") return { ok: false };
    if (!/^https:\/\/[^\s/]+[^\s]*$/.test(r) || !isJoinKey(j)) return { ok: false };
    return { ok: true, relayUrl: r, joinKey: j };
  } catch {
    return { ok: false };
  }
}
