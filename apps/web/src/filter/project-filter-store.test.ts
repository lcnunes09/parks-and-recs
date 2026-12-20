import { describe, expect, it } from "vitest";
import { ProjectFilterStore } from "./project-filter-store.ts";

function memory(start: string | null = null) {
  let text = start;
  return {
    getItem: () => text,
    setItem: (_key: string, value: string) => {
      text = value;
    },
  };
}

describe("ProjectFilterStore", () => {
  it("remembers which projects the Threads panel shows, in this browser", () => {
    const storage = memory();
    new ProjectFilterStore({ storage }).save(["alpha", "beta"]);

    expect(new ProjectFilterStore({ storage }).read()).toEqual(["alpha", "beta"]);
  });

  it("remembers which projects it knew when you chose, so a later project can be told from one you left out", () => {
    const storage = memory();
    new ProjectFilterStore({ storage }).save(["alpha"], ["alpha", "beta"]);
    const again = new ProjectFilterStore({ storage });

    expect(again.read()).toEqual(["alpha"]);
    expect(again.readKnown()).toEqual(["alpha", "beta"]);
  });

  it("still reads a choice saved before it remembered what it knew, as knowing nothing", () => {
    const old = new ProjectFilterStore({ storage: memory('["alpha","beta"]') });

    expect(old.read()).toEqual(["alpha", "beta"]);
    expect(old.readKnown()).toEqual([]);
  });

  it("starts with every project (an empty choice) when nothing was saved", () => {
    expect(new ProjectFilterStore({ storage: memory() }).read()).toEqual([]);
  });

  it.each(["not json", "{}", '[1, "a"]', JSON.stringify(["x".repeat(300)]), '"alpha"'])(
    "treats what comes back as untrusted, keeping only short text entries (%s)",
    (start) => {
      const read = new ProjectFilterStore({ storage: memory(start) }).read();
      expect(read.every((name) => typeof name === "string" && name.length <= 128)).toBe(true);
    },
  );

  it("keeps a bounded list, so it never grows without end", () => {
    const storage = memory();
    new ProjectFilterStore({ storage }).save(Array.from({ length: 120 }, (_, i) => `p${String(i)}`));

    expect(new ProjectFilterStore({ storage }).read()).toHaveLength(50);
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
    const store = new ProjectFilterStore({ storage: blocked });

    expect(store.read()).toEqual([]);
    expect(() => {
      store.save(["alpha"]);
    }).not.toThrow();
  });
});
