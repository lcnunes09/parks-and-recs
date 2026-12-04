import { describe, expect, it } from "vitest";
import { CEO_LOOK, type FullLook } from "../office-model/index.ts";
import { CeoLookStore } from "./ceo-look-store.ts";

const KEY = "parks-and-recs.ceo-look";

function memoryStorage(start: Record<string, string> = {}) {
  const items = new Map(Object.entries(start));
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
}

const RED_BUN: FullLook = { ...CEO_LOOK, style: "bun", hair: "#b4472d" };

describe("CeoLookStore", () => {
  it("starts with long dark hair until you choose", () => {
    expect(new CeoLookStore({ storage: memoryStorage() }).read()).toEqual(CEO_LOOK);
  });

  it("Remembered: a look you saved is there after a reload in the same browser", () => {
    const storage = memoryStorage();
    new CeoLookStore({ storage }).save(RED_BUN);

    expect(new CeoLookStore({ storage }).read()).toEqual(RED_BUN);
  });

  it("ignores stored text that is not a look", () => {
    for (const bad of ["not json", "null", "42", "[]", '"bun"']) {
      expect(new CeoLookStore({ storage: memoryStorage({ [KEY]: bad }) }).read()).toEqual(CEO_LOOK);
    }
  });

  it("checks every field against the allowed choices and keeps the default for anything else", () => {
    const stored = JSON.stringify({
      style: "bun",
      hair: "#b4472d",
      skin: "url(javascript:alert(1))",
      shirt: "#123456",
      accessory: "crown",
      extra: "ignored",
    });
    const look = new CeoLookStore({ storage: memoryStorage({ [KEY]: stored }) }).read();

    expect(look).toEqual({ ...CEO_LOOK, style: "bun", hair: "#b4472d" });
  });

  it("works when the browser blocks storage: the default to read, and saving does nothing", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const store = new CeoLookStore({ storage: blocked });

    expect(store.read()).toEqual(CEO_LOOK);
    expect(() => {
      store.save(RED_BUN);
    }).not.toThrow();
  });
});
