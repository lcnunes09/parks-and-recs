import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/*
 * The signed note (automatic-updates, decision 1). Your computer signs a small note that says "the current cloud
 * reporter is the file with this checksum, and this is its number"; a cloud thread installs a reporter only after
 * checking that note against your public key, which is the one part of the setup line that never changes.
 *
 * Ed25519 from Node's own crypto, so no dependency. Every check fails closed: any doubt returns `ok: false` with one
 * fixed reason, and nothing here throws on bad input, because the cloud side must never block a session.
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   The key lives in the owner's own office folder, a path the caller passes in, never outside input. */

const KEY_FILE = "reporter-signing.key";
const CHECKSUM = /^[0-9a-f]{64}$/;
const MAX_NUMBER = 1_000_000;

/** What travels: the exact text that was signed, and its signature (base64). Verification uses the text as sent. */
export interface SignedNote {
  readonly manifest: string;
  readonly signature: string;
}

export interface SigningKey {
  /** True when this call made a new key (the setup line then changes once; the office says so). */
  readonly created: boolean;
  /** The public half, base64: the only part that goes in the setup line. */
  readonly publicKey: string;
  /** Signs text and returns the base64 signature. The private half never leaves this object. */
  readonly sign: (text: string) => string;
}

export type Verdict =
  | { readonly ok: true; readonly n: number; readonly sha256: string }
  | { readonly ok: false; readonly reason: "signature" | "manifest" | "old" | "missing" };

const publicKeyText = (publicKey: KeyObject): string =>
  publicKey.export({ type: "spki", format: "der" }).toString("base64");

/** Reads the key in `folder`, or makes one (mode 0600) the first time. Never prints or returns the private half. */
export function loadOrCreateSigningKey(folder: string): SigningKey {
  const file = join(folder, KEY_FILE);
  const created = !existsSync(file);
  if (created) {
    mkdirSync(folder, { recursive: true });
    const { privateKey } = generateKeyPairSync("ed25519");
    writeFileSync(file, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
    chmodSync(file, 0o600);
  }
  const privateKey = createPrivateKey(readFileSync(file, "utf8"));
  return {
    created,
    publicKey: publicKeyText(createPublicKey(privateKey)),
    sign: (text) => sign(null, Buffer.from(text), privateKey).toString("base64"),
  };
}

/** Builds and signs the note for a reporter with this checksum and number. */
export function signManifest(key: SigningKey, fields: { n: number; sha256: string }): SignedNote {
  const manifest = JSON.stringify({ v: 1, n: fields.n, sha256: fields.sha256 });
  return { manifest, signature: key.sign(manifest) };
}

/** Reads the fields of a manifest's text, or undefined when it is not exactly what this version understands. */
export function readManifest(text: string): { n: number; sha256: string } | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof parsed !== "object" || parsed === null) return undefined;
  const { v, n, sha256 } = parsed as Record<string, unknown>;
  if (v !== 1 || typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > MAX_NUMBER) return undefined;
  if (typeof sha256 !== "string" || !CHECKSUM.test(sha256)) return undefined;
  return { n, sha256 };
}

/** Whether `signature` (base64) is genuine for exactly `text` under `publicKey`; false, never an error, on any doubt. */
export function signatureMatches(publicKey: string, text: string, signature: string): boolean {
  try {
    const key = createPublicKey({ key: Buffer.from(publicKey, "base64"), format: "der", type: "spki" });
    return verify(null, Buffer.from(text), key, Buffer.from(signature, "base64"));
  } catch {
    return false;
  }
}

/**
 * Checks a note against a public key and the number the reader already has. Accepted only when the signature is
 * genuine for the text exactly as sent, the text is well formed, and its number is larger than `haveNumber`.
 */
export function verifySignedNote(
  note: unknown,
  { publicKey, haveNumber }: { publicKey: string; haveNumber: number },
): Verdict {
  if (typeof note !== "object" || note === null) return { ok: false, reason: "missing" };
  const { manifest, signature } = note as Record<string, unknown>;
  if (typeof manifest !== "string" || typeof signature !== "string" || signature === "") {
    return { ok: false, reason: "missing" };
  }
  if (!signatureMatches(publicKey, manifest, signature)) return { ok: false, reason: "signature" };
  const fields = readManifest(manifest);
  if (fields === undefined) return { ok: false, reason: "manifest" };
  if (fields.n <= haveNumber) return { ok: false, reason: "old" };
  return { ok: true, ...fields };
}
