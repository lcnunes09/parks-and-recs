import { describe, expect, it, vi } from "vitest";
import { fetchSeedFromRelay, sharedLifeSeed } from "./relay-seed.ts";

const settings = { url: "https://relay.example", readKey: "r".repeat(43) };

function withFetch<T>(answer: () => Promise<Response>, run: (seen: unknown[][]) => Promise<T>): Promise<T> {
  const seen: unknown[][] = [];
  vi.stubGlobal("fetch", (...args: unknown[]) => {
    seen.push(args);
    return answer();
  });
  return run(seen).finally(() => {
    vi.unstubAllGlobals();
  });
}

describe("fetchSeedFromRelay", () => {
  it("asks for the shared seed with the read key", async () => {
    await withFetch(
      () => Promise.resolve(new Response(JSON.stringify({ seed: "abc-123" }), { status: 200 })),
      async (seen) => {
        expect(await fetchSeedFromRelay(settings)()).toBe("abc-123");
        expect(seen[0]?.[0]).toBe("https://relay.example/seed");
        expect((seen[0]?.[1] as RequestInit).headers).toEqual({ authorization: `Bearer ${"r".repeat(43)}` });
      },
    );
  });

  it.each([
    ["a turned-away key", () => Promise.resolve(new Response("no", { status: 401 }))],
    ["a broken relay", () => Promise.resolve(new Response("oops", { status: 500 }))],
    ["no seed made yet", () => Promise.resolve(new Response(JSON.stringify({}), { status: 200 }))],
    [
      "a seed with odd characters",
      () => Promise.resolve(new Response(JSON.stringify({ seed: "a b/../c" }), { status: 200 })),
    ],
    [
      "a seed that is not text",
      () => Promise.resolve(new Response(JSON.stringify({ seed: 42 }), { status: 200 })),
    ],
  ])("fails on %s", async (_name, answer) => {
    await withFetch(answer, async () => {
      await expect(fetchSeedFromRelay(settings)()).rejects.toThrow();
    });
  });
});

describe("sharedLifeSeed", () => {
  it("plays the day from the relay's seed, so every computer plays the same day", async () => {
    const said: string[] = [];
    const seed = await sharedLifeSeed({
      fetchSeed: () => Promise.resolve("shared-seed"),
      fallback: "inst_mine",
      say: (line) => said.push(line),
    });
    expect(seed).toBe("shared-seed");
    expect(said).toEqual([]);
  });

  it("falls back to this computer's own seed, and says so, when the relay cannot be reached", async () => {
    const said: string[] = [];
    const seed = await sharedLifeSeed({
      fetchSeed: () => Promise.reject(new Error("offline")),
      fallback: "inst_mine",
      say: (line) => said.push(line),
    });
    expect(seed).toBe("inst_mine");
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/restart/i);
    expect(said[0]).not.toContain("offline");
  });
});
