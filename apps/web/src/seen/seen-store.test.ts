import { describe, expect, it } from "vitest";
import { SeenStore } from "./seen-store.ts";

function memory(start: string | null = null) {
  let text = start;
  return {
    getItem: () => text,
    setItem: (_key: string, value: string) => {
      text = value;
    },
    text: () => text,
  };
}

describe("SeenStore", () => {
  it("remembers the replies you marked Got it, in this browser", () => {
    const storage = memory();
    new SeenStore({ storage }).save(new Set(["a@1", "b@2"]));

    expect([...new SeenStore({ storage }).read()]).toEqual(["a@1", "b@2"]);
  });

  it.each(["not json", "{}", '[1, "a@1"]', JSON.stringify(["x".repeat(300)])])(
    "treats what comes back as untrusted, keeping only short text entries (%s)",
    (start) => {
      const read = new SeenStore({ storage: memory(start) }).read();
      expect([...read].every((key) => typeof key === "string" && key.length <= 200)).toBe(true);
    },
  );

  it("keeps only the latest 200, so it never grows without end", () => {
    const storage = memory();
    new SeenStore({ storage }).save(new Set(Array.from({ length: 250 }, (_, i) => `a@${String(i)}`)));
    const read = [...new SeenStore({ storage }).read()];

    expect(read).toHaveLength(200);
    expect(read.at(-1)).toBe("a@249");
  });

  it("carries on with nothing remembered when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const store = new SeenStore({ storage: blocked });

    expect(store.read().size).toBe(0);
    expect(() => {
      store.save(new Set(["a@1"]));
    }).not.toThrow();
  });
});
