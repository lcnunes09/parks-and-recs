import { verifySignedNote } from "./reporter-signing.ts";

/*
 * A cloud environment caches its setup, so the stable line alone cannot be trusted to run for every new thread. So
 * the installed reporter also looks for a newer one itself, at the start of each session (automatic-updates,
 * "Cloud threads keep their reporter current"). It asks the relay for the signed note, checks it with the public
 * key remembered at install, and replaces itself only for a genuine, newer, matching file. It never throws and
 * never prints: any doubt means "keep what I have".
 */

/** What the installed reporter remembers about who it trusts; no secret, only the public key and the address. */
export interface Trust {
  readonly publicKey: string;
  readonly relay: string;
  /** The number of the signed note the installed reporter came from. */
  readonly n: number;
}

const RELAY = /^https:\/\/[A-Za-z0-9.:-]+$/;
const KEY = /^[A-Za-z0-9+/]{40,100}={0,2}$/;
/** A reporter is a little over half a megabyte; this leaves room to grow (the relay's limit is the same). */
export const MAX_REPORTER_BYTES = 1_500_000;

export function parseTrust(text: string): Trust | undefined {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof value !== "object" || value === null) return undefined;
  const { publicKey, relay, n } = value as Record<string, unknown>;
  if (typeof publicKey !== "string" || !KEY.test(publicKey)) return undefined;
  if (typeof relay !== "string" || !RELAY.test(relay)) return undefined;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0) return undefined;
  return { publicKey, relay, n };
}

export interface RefreshPorts {
  readTrust(): Trust | undefined;
  writeTrust(trust: Trust): void;
  /** Rejects on any failure; a short timeout is the port's job, so a slow relay never delays a session. */
  fetchJson(url: string): Promise<unknown>;
  fetchBytes(url: string, maxBytes: number): Promise<Uint8Array>;
  sha256(bytes: Uint8Array): string;
  /** Replaces the installed reporter in one step (write beside it, then rename), never half a file. */
  replaceReporter(bytes: Uint8Array): void;
  /** Places or updates the permanent rules line in the computer's own instructions file; may throw, never matters. */
  placeRules(): void;
}

export async function refreshReporter(ports: RefreshPorts): Promise<"switched" | "kept"> {
  try {
    return await switchReporter(ports);
  } catch {
    return "kept";
  } finally {
    // The permanent line is placed or brought up to date on every session start, so a computer set up before the line
    // existed gets it without running setup again. It is idempotent and a failure here is never visible.
    try {
      ports.placeRules();
    } catch {
      // Nothing to do: the next session start tries again.
    }
  }
}

async function switchReporter(ports: RefreshPorts): Promise<"switched" | "kept"> {
  const trust = ports.readTrust();
  if (trust === undefined) return "kept";
  const verdict = verifySignedNote(await ports.fetchJson(`${trust.relay}/reporter/current`), {
    publicKey: trust.publicKey,
    haveNumber: trust.n,
  });
  if (!verdict.ok) return "kept";
  const bytes = await ports.fetchBytes(`${trust.relay}/reporter/${verdict.sha256}`, MAX_REPORTER_BYTES);
  if (bytes.length > MAX_REPORTER_BYTES || ports.sha256(bytes) !== verdict.sha256) return "kept";
  ports.replaceReporter(bytes);
  ports.writeTrust({ ...trust, n: verdict.n });
  return "switched";
}
