import { stableSetupLine } from "./stable-setup-line.ts";
import { loadOrCreateSigningKey, readManifest, signManifest } from "./reporter-signing.ts";

/*
 * Putting a cloud reporter online with its signed note (automatic-updates, "Signed reporter"): the file first, then
 * the note that names it, so a cloud thread never reads a note for a file the relay does not have yet. The relay
 * calls come in through a small interface so the order and the secrets rules are tested without a network.
 * Only your computer key goes to the relay (as the sign-in header); the signing key never leaves its folder.
 */

export interface RelayCalls {
  /** Puts text at a path with your computer key; answers the status. */
  put(path: string, body: string, computerKey: string): Promise<number>;
  /** Reads text with no key; undefined when there is nothing (404) or the relay cannot be reached. */
  get(path: string): Promise<string | undefined>;
}

export interface PublishInput {
  readonly relayUrl: string;
  readonly computerKey: string;
  readonly hash: string;
  readonly bundle: string;
  /** Where the signing key lives (the office folder). */
  readonly keyFolder: string;
  readonly relay: RelayCalls;
}

export interface Published {
  readonly n: number;
  readonly publicKey: string;
  /** True when this publish made a new key, so the setup line is a new one. */
  readonly keyCreated: boolean;
  readonly line: string;
  /** True when the note online already named this exact reporter, so nothing was sent and the number did not move. */
  readonly unchanged: boolean;
}

/** The note online now (its number and the checksum it names), or undefined when there is none. */
async function onlineNote(relay: RelayCalls): Promise<{ n: number; sha256: string } | undefined> {
  const body = await relay.get("/reporter/current");
  if (body === undefined) return undefined;
  try {
    const { manifest } = JSON.parse(body) as { manifest?: unknown };
    return typeof manifest === "string" ? readManifest(manifest) : undefined;
  } catch {
    return undefined;
  }
}

export async function publishSigned(input: PublishInput): Promise<Published> {
  const key = loadOrCreateSigningKey(input.keyFolder);
  const line = stableSetupLine(input.relayUrl, key.publicKey);
  const online = await onlineNote(input.relay);
  // The same reporter again: a new note would only raise the number and make every cloud thread fetch it for nothing.
  if (online?.sha256 === input.hash && !key.created) {
    return { n: online.n, publicKey: key.publicKey, keyCreated: false, line, unchanged: true };
  }
  const fileStatus = await input.relay.put(`/reporter/${input.hash}`, input.bundle, input.computerKey);
  if (fileStatus !== 201) {
    throw new Error(`The relay did not take the file (it answered ${String(fileStatus)}).`);
  }
  const n = (online?.n ?? 0) + 1;
  const note = signManifest(key, { n, sha256: input.hash });
  const noteStatus = await input.relay.put("/reporter/current", JSON.stringify(note), input.computerKey);
  if (noteStatus !== 201) {
    throw new Error(`The relay did not take the signed note (it answered ${String(noteStatus)}).`);
  }
  return {
    n,
    publicKey: key.publicKey,
    keyCreated: key.created,
    line,
    unchanged: false,
  };
}
