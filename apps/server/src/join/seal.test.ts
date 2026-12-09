import { describe, expect, it } from "vitest";
import { makeJoinKeyPair, openKeys, sealKeys } from "./seal.ts";

const KEYS = { readKey: "r".repeat(43), computerKey: "c".repeat(43) };

describe("sealing the working keys for the computer that asked", () => {
  it("opens with the private key of the computer it was sealed for", () => {
    const asker = makeJoinKeyPair();

    const sealed = sealKeys(KEYS, asker.publicKey);

    expect(openKeys(sealed, asker.privateKey)).toEqual(KEYS);
  });

  it("is fit for the relay: plain URL-safe text of the length it accepts, with no key in the clear", () => {
    const sealed = sealKeys(KEYS, makeJoinKeyPair().publicKey);

    expect(sealed).toMatch(/^[A-Za-z0-9_-]{60,1200}$/);
    expect(sealed).not.toContain(KEYS.readKey);
    expect(sealed).not.toContain(KEYS.computerKey);
  });

  it("does not open for any other computer", () => {
    const sealed = sealKeys(KEYS, makeJoinKeyPair().publicKey);

    expect(openKeys(sealed, makeJoinKeyPair().privateKey)).toBeUndefined();
  });

  it("does not open when a single character was changed in transit", () => {
    const asker = makeJoinKeyPair();
    const sealed = sealKeys(KEYS, asker.publicKey);
    const last = sealed.length - 3;
    const swapped = sealed.charAt(last) === "A" ? "B" : "A";
    const changed = `${sealed.slice(0, last)}${swapped}${sealed.slice(last + 1)}`;

    expect(openKeys(changed, asker.privateKey)).toBeUndefined();
  });

  it("seals differently each time, so the relay cannot tell two answers are alike", () => {
    const { publicKey } = makeJoinKeyPair();

    expect(sealKeys(KEYS, publicKey)).not.toBe(sealKeys(KEYS, publicKey));
  });

  it("refuses a public key that is not one, and garbage that is not sealed text", () => {
    expect(() => sealKeys(KEYS, "short")).toThrow();
    expect(openKeys("nonsense", makeJoinKeyPair().privateKey)).toBeUndefined();
  });

  it("makes a public key the relay will take (43 URL-safe characters)", () => {
    expect(makeJoinKeyPair().publicKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});
