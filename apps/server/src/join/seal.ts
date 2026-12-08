/**
 * Sealing the working keys for one computer (join-with-office-code). The new computer makes a key pair and sends
 * only the public half. The owner's office seals the read and computer keys to it, so the relay carries them but can
 * never read them, and no other computer can open them. Built from Node's own crypto: X25519 to agree a secret,
 * HKDF to turn it into a key, AES-256-GCM to seal (which also notices any change to the sealed text).
 */
import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  type KeyObject,
} from "node:crypto";

const PUBLIC_KEY_LENGTH = 32;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const INFO = Buffer.from("parks-and-recs office code v1");

/** X25519 public keys are 32 bytes; this is the fixed prefix of their DER wrapping, so only the 32 bytes travel. */
const SPKI_PREFIX = Buffer.from("302a300506032b656e032100", "hex");

const b64u = (bytes: Buffer): string => bytes.toString("base64url");

export interface JoinKeyPair {
  /** 43 URL-safe characters: sent to the relay with the request. */
  readonly publicKey: string;
  /** Kept on the asking computer only (in a file only you can read) until the answer comes. */
  readonly privateKey: string;
}

export interface WorkingKeys {
  readonly readKey: string;
  readonly computerKey: string;
}

export function makeJoinKeyPair(): JoinKeyPair {
  const { publicKey, privateKey } = generateKeyPairSync("x25519");
  const raw = publicKey.export({ format: "der", type: "spki" }).subarray(SPKI_PREFIX.length);
  return {
    publicKey: b64u(Buffer.from(raw)),
    privateKey: b64u(Buffer.from(privateKey.export({ format: "der", type: "pkcs8" }))),
  };
}

const publicKeyFrom = (text: string): KeyObject => {
  const raw = Buffer.from(text, "base64url");
  if (raw.length !== PUBLIC_KEY_LENGTH) throw new Error("That is not a public key.");
  return createPublicKey({ key: Buffer.concat([SPKI_PREFIX, raw]), format: "der", type: "spki" });
};

const keyFrom = (secret: Buffer, salt: Buffer): Buffer =>
  Buffer.from(hkdfSync("sha256", secret, salt, INFO, 32));

/** Seals the keys for the holder of the private half of `recipientPublicKey`. */
export function sealKeys(keys: WorkingKeys, recipientPublicKey: string): string {
  const recipient = publicKeyFrom(recipientPublicKey);
  const ephemeral = generateKeyPairSync("x25519");
  const secret = diffieHellman({ privateKey: ephemeral.privateKey, publicKey: recipient });
  const ephemeralPublic = Buffer.from(
    ephemeral.publicKey.export({ format: "der", type: "spki" }).subarray(SPKI_PREFIX.length),
  );
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret, ephemeralPublic), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(keys), "utf8"), cipher.final()]);
  return b64u(Buffer.concat([ephemeralPublic, iv, body, cipher.getAuthTag()]));
}

/** The keys, or undefined when this is not sealed for this private key or was changed on the way. */
export function openKeys(sealed: string, privateKey: string): WorkingKeys | undefined {
  try {
    const bytes = Buffer.from(sealed, "base64url");
    if (bytes.length < PUBLIC_KEY_LENGTH + IV_LENGTH + TAG_LENGTH + 1) return undefined;
    const ephemeralPublic = bytes.subarray(0, PUBLIC_KEY_LENGTH);
    const iv = bytes.subarray(PUBLIC_KEY_LENGTH, PUBLIC_KEY_LENGTH + IV_LENGTH);
    const body = bytes.subarray(PUBLIC_KEY_LENGTH + IV_LENGTH, bytes.length - TAG_LENGTH);
    const tag = bytes.subarray(bytes.length - TAG_LENGTH);
    const secret = diffieHellman({
      privateKey: createPrivateKey({
        key: Buffer.from(privateKey, "base64url"),
        format: "der",
        type: "pkcs8",
      }),
      publicKey: publicKeyFrom(b64u(Buffer.from(ephemeralPublic))),
    });
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret, Buffer.from(ephemeralPublic)), iv);
    decipher.setAuthTag(tag);
    const text = Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
    const { readKey, computerKey } = JSON.parse(text) as Record<string, unknown>;
    return typeof readKey === "string" && typeof computerKey === "string"
      ? { readKey, computerKey }
      : undefined;
  } catch {
    return undefined;
  }
}
