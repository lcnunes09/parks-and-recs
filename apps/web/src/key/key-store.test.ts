import { describe, expect, it } from "vitest";
import { KeyStore, type KeyStoreDeps } from "./key-store.ts";

const KEY = "abcdefghijklmnopqrstuvwxyz0123456789_-AB";

function fakePage(hash = "", stored?: string) {
  const items = new Map<string, string>(stored === undefined ? [] : [["parks-and-recs.key", stored]]);
  const replaced: string[] = [];
  const deps: KeyStoreDeps = {
    location: { hash, pathname: "/", search: "" },
    replaceUrl: (url) => replaced.push(url),
    storage: {
      getItem: (k) => items.get(k) ?? null,
      setItem: (k, v) => void items.set(k, v),
      removeItem: (k) => void items.delete(k),
    },
  };
  return { deps, items, replaced };
}

describe("KeyStore", () => {
  it("takes the key from the private link, remembers it and clears the address bar", () => {
    const page = fakePage(`#key=${KEY}`);

    expect(new KeyStore(page.deps).key()).toBe(KEY);
    expect(page.items.get("parks-and-recs.key")).toBe(KEY);
    expect(page.replaced).toEqual(["/"]);
  });

  it("uses the remembered key on the next visit, without touching the address", () => {
    const page = fakePage("", KEY);

    expect(new KeyStore(page.deps).key()).toBe(KEY);
    expect(page.replaced).toEqual([]);
  });

  it("has no key in a browser that never had the link", () => {
    expect(new KeyStore(fakePage().deps).key()).toBeUndefined();
  });

  it("forgets the key when the office refuses it", () => {
    const page = fakePage("", KEY);
    const store = new KeyStore(page.deps);

    store.forget();

    expect(store.key()).toBeUndefined();
    expect(page.items.size).toBe(0);
  });

  it("ignores a key that does not look like an office key, but still clears it from the address", () => {
    const page = fakePage("#key=short<script>");

    expect(new KeyStore(page.deps).key()).toBeUndefined();
    expect(page.items.size).toBe(0);
    expect(page.replaced).toEqual(["/"]);
  });

  it("keeps the rest of the address when clearing the key", () => {
    const page = fakePage(`#key=${KEY}`);
    const deps = {
      ...page.deps,
      location: { hash: `#key=${KEY}`, pathname: "/office", search: "?tab=board" },
    };

    new KeyStore(deps).key();

    expect(page.replaced).toEqual(["/office?tab=board"]);
  });

  it("still works when the browser blocks storage, for this visit only", () => {
    const page = fakePage(`#key=${KEY}`);
    const throwing = () => {
      throw new Error("blocked");
    };
    const deps = { ...page.deps, storage: { getItem: throwing, setItem: throwing, removeItem: throwing } };
    const store = new KeyStore(deps);

    expect(store.key()).toBe(KEY);
    store.forget();
    expect(store.key()).toBeUndefined();
  });
});
