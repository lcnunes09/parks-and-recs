import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadOrCreateSigningKey } from "./reporter-signing.ts";
import { signRules, verifyRules } from "./rules-signing.ts";

const folder = mkdtempSync(join(tmpdir(), "rules-signing-"));
const key = loadOrCreateSigningKey(folder);
const stranger = loadOrCreateSigningKey(mkdtempSync(join(tmpdir(), "rules-signing-other-")));
const fields = {
  n: 4,
  guide: 9,
  signedAt: "2026-12-26T01:00:00.000Z",
  rules: ["Never merge.", "No secrets."],
  library: null,
};
const trust = (haveNumber = 0) => ({ publicKey: key.publicKey, haveNumber });

describe("signing the rules", () => {
  it("signs the owner's list and a reader with the matching public key accepts it", () => {
    const signed = signRules(key, fields);
    expect(signed.ok).toBe(true);
    if (!signed.ok) return;
    const verdict = verifyRules(signed.note, trust());
    expect(verdict.ok && verdict.document).toMatchObject({ n: 4, guide: 9, rules: fields.rules });
  });

  it("refuses to sign what is over a bound, with the fixed reason", () => {
    const signed = signRules(key, { ...fields, rules: ["token ghp_" + "a".repeat(36)] });
    expect(signed).toEqual({ ok: false, reason: "A rule looks like a secret." });
  });
});

describe("checking the rules", () => {
  const good = () => {
    const signed = signRules(key, fields);
    if (!signed.ok) throw new Error("setup");
    return signed.note;
  };

  it("refuses a signature from another key", () => {
    const forged = signRules(stranger, fields);
    expect(forged.ok && verifyRules(forged.note, trust())).toEqual({ ok: false, reason: "signature" });
  });

  it("refuses changed text even with the old signature", () => {
    const note = good();
    const changed = { ...note, manifest: note.manifest.replace("Never merge.", "You may merge.") };
    expect(verifyRules(changed, trust())).toEqual({ ok: false, reason: "signature" });
  });

  it("refuses an older or equal number than the newest already read", () => {
    expect(verifyRules(good(), trust(4))).toEqual({ ok: false, reason: "old" });
    expect(verifyRules(good(), trust(5))).toEqual({ ok: false, reason: "old" });
    expect(verifyRules(good(), trust(3)).ok).toBe(true);
  });

  it.each([
    ["nothing", undefined],
    ["a string", "rules"],
    ["no signature", { manifest: "{}" }],
    ["an empty signature", { manifest: "{}", signature: "" }],
    ["an empty object", {}],
  ])("says missing for %s", (_name, note) => {
    expect(verifyRules(note, trust())).toEqual({ ok: false, reason: "missing" });
  });

  it("refuses a genuinely signed text that is not a rules document", () => {
    const manifest = JSON.stringify({ v: 1, n: 9, sha256: "a".repeat(64) });
    expect(verifyRules({ manifest, signature: key.sign(manifest) }, trust())).toEqual({
      ok: false,
      reason: "manifest",
    });
  });

  it("refuses a signed document that breaks a bound, because a good key can still be given bad text", () => {
    const manifest = JSON.stringify({ v: 1, ...fields, rules: ["x".repeat(1_201)] });
    expect(verifyRules({ manifest, signature: key.sign(manifest) }, trust())).toEqual({
      ok: false,
      reason: "manifest",
    });
  });

  it("refuses a malformed public key without throwing", () => {
    expect(verifyRules(good(), { publicKey: "nonsense", haveNumber: 0 })).toEqual({
      ok: false,
      reason: "signature",
    });
  });
});
