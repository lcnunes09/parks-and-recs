import { describe, expect, it } from "vitest";
import { officeNetworkNote } from "./office-network-note.ts";

describe("officeNetworkNote", () => {
  it("says how long the name lookup took and the longest busy pause", async () => {
    let t = 1_000;
    const note = await officeNetworkNote({
      lookup: () => {
        t += 42;
        return Promise.resolve([]);
      },
      now: () => t,
      longestPauseMs: () => 1234.6,
    });
    expect(note).toContain("looking up api.github.com took 42 ms");
    expect(note).toContain("longest busy pause was 1235 ms");
  });

  it("says the lookup failed, with its code only", async () => {
    let t = 0;
    const note = await officeNetworkNote({
      lookup: () => {
        t += 5000;
        return Promise.reject(Object.assign(new Error("getaddrinfo SECRET"), { code: "EAI_AGAIN" }));
      },
      now: () => t,
      longestPauseMs: () => 0,
    });
    expect(note).toContain("failed after 5000 ms (EAI_AGAIN)");
    expect(note).not.toContain("SECRET");
  });
});
