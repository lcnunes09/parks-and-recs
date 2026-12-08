import { mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadOrCreateSigningKey,
  signManifest,
  verifySignedNote,
  type SignedNote,
} from "./reporter-signing.ts";

const HASH = "a".repeat(64);
const OTHER = "b".repeat(64);
const keyFolder = () => mkdtempSync(join(tmpdir(), "signing-"));

describe("the signing key", () => {
  it("is made on first use, kept private to its owner, and reused afterwards", () => {
    const folder = keyFolder();
    const first = loadOrCreateSigningKey(folder);
    const second = loadOrCreateSigningKey(folder);
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.publicKey).toBe(first.publicKey);
    if (process.platform !== "win32") {
      expect(statSync(join(folder, "reporter-signing.key")).mode & 0o777).toBe(0o600);
    }
  });

  it("never appears in what the module hands back for printing", () => {
    const folder = keyFolder();
    const key = loadOrCreateSigningKey(folder);
    const secret = readFileSync(join(folder, "reporter-signing.key"), "utf8");
    expect(JSON.stringify(key)).not.toContain(secret.trim());
    expect(Object.keys(key).sort()).toEqual(["created", "publicKey", "sign"]);
  });
});

describe("a signed note", () => {
  const folder = keyFolder();
  const key = loadOrCreateSigningKey(folder);
  const note = signManifest(key, { n: 5, sha256: HASH });

  it("is accepted when genuine and newer than what the reader has", () => {
    expect(verifySignedNote(note, { publicKey: key.publicKey, haveNumber: 4 })).toEqual({
      ok: true,
      n: 5,
      sha256: HASH,
    });
  });

  it("is accepted by a reader that has nothing yet", () => {
    expect(verifySignedNote(note, { publicKey: key.publicKey, haveNumber: 0 }).ok).toBe(true);
  });

  it("is refused when it is not newer than what the reader has", () => {
    expect(verifySignedNote(note, { publicKey: key.publicKey, haveNumber: 5 })).toEqual({
      ok: false,
      reason: "old",
    });
    expect(verifySignedNote(note, { publicKey: key.publicKey, haveNumber: 9 }).ok).toBe(false);
  });

  it("is refused when someone else signed it", () => {
    const stranger = loadOrCreateSigningKey(keyFolder());
    const forged = signManifest(stranger, { n: 6, sha256: OTHER });
    expect(verifySignedNote(forged, { publicKey: key.publicKey, haveNumber: 0 })).toEqual({
      ok: false,
      reason: "signature",
    });
  });

  it("is refused when the signed words were changed afterwards", () => {
    const changed: SignedNote = { ...note, manifest: note.manifest.replace(HASH, OTHER) };
    expect(verifySignedNote(changed, { publicKey: key.publicKey, haveNumber: 0 })).toEqual({
      ok: false,
      reason: "signature",
    });
  });

  it.each([
    ["no signature", { manifest: note.manifest }],
    ["an empty signature", { manifest: note.manifest, signature: "" }],
    ["not an object", "hello"],
    ["nothing", undefined],
    ["a number as the manifest", { manifest: 5, signature: note.signature }],
  ])("is refused with %s", (_name, value) => {
    expect(verifySignedNote(value, { publicKey: key.publicKey, haveNumber: 0 }).ok).toBe(false);
  });

  it("is refused when it is genuine but malformed inside", () => {
    for (const manifest of [
      "not json",
      JSON.stringify({ v: 2, n: 1, sha256: HASH }),
      JSON.stringify({ v: 1, n: -1, sha256: HASH }),
      JSON.stringify({ v: 1, n: 1.5, sha256: HASH }),
      JSON.stringify({ v: 1, n: 1, sha256: "xyz" }),
    ]) {
      const odd = { manifest, signature: key.sign(manifest) };
      expect(verifySignedNote(odd, { publicKey: key.publicKey, haveNumber: 0 })).toEqual({
        ok: false,
        reason: "manifest",
      });
    }
  });

  it("is refused, not thrown on, when the public key itself is garbage", () => {
    expect(verifySignedNote(note, { publicKey: "not a key", haveNumber: 0 }).ok).toBe(false);
  });
});
