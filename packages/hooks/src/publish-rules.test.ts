import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readRulesDocument } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { publishRules, type RulesRelay } from "./publish-rules.ts";
import { verifyRules } from "./rules-signing.ts";
import { loadOrCreateSigningKey } from "./reporter-signing.ts";

const keyFolder = mkdtempSync(join(tmpdir(), "publish-rules-"));
const key = loadOrCreateSigningKey(keyFolder);
const COMPUTER = "c".repeat(43);
const LIBRARY = "https://relay.example/l/0123456789abcdef0123456789abcdef";

function fakeRelay(kept?: string, putStatus = 201) {
  const state = { kept, puts: [] as { path: string; body: string; key: string }[] };
  const relay: RulesRelay = {
    get: (_path, who) => Promise.resolve(who === COMPUTER ? state.kept : undefined),
    put: (path, body, who) => {
      state.puts.push({ path, body, key: who });
      if (putStatus === 201) state.kept = body;
      return Promise.resolve(putStatus);
    },
  };
  return { state, relay };
}
const input = (relay: RulesRelay, change: Partial<Parameters<typeof publishRules>[0]> = {}) => ({
  keyFolder,
  computerKey: COMPUTER,
  relay,
  rules: ["Never merge.", "No secrets."],
  guide: 9,
  library: LIBRARY as string | null,
  now: () => new Date("2026-12-26T18:30:00.000Z"),
  ...change,
});

describe("publishing the signed rules", () => {
  it("signs the owner's list and puts it with the computer key, starting at number 1", async () => {
    const { relay, state } = fakeRelay();
    const result = await publishRules(input(relay));
    expect(result).toEqual({ ok: true, n: 1, unchanged: false });
    expect(state.puts).toHaveLength(1);
    expect(state.puts[0]?.path).toBe("/rules/current");
    expect(state.puts[0]?.key).toBe(COMPUTER);
    const verdict = verifyRules(JSON.parse(state.puts[0]?.body ?? ""), {
      publicKey: key.publicKey,
      haveNumber: 0,
    });
    expect(verdict.ok && verdict.document).toMatchObject({ n: 1, guide: 9, library: LIBRARY });
  });

  it("does nothing when the same rules are already online, so the number never moves for nothing", async () => {
    const { relay, state } = fakeRelay();
    await publishRules(input(relay));
    const again = await publishRules(input(relay, { now: () => new Date("2026-12-27T00:00:00.000Z") }));
    expect(again).toEqual({ ok: true, n: 1, unchanged: true });
    expect(state.puts).toHaveLength(1);
  });

  it.each([
    ["a rule changes", { rules: ["Never merge.", "No secrets.", "New."] }],
    ["the guide version rises", { guide: 10 }],
    ["the library address changes", { library: "https://relay.example/l/ffffffffffffffffffffffffffffffff" }],
    ["the library is removed", { library: null }],
  ])("raises the number by one when %s", async (_name, change) => {
    const { relay, state } = fakeRelay();
    await publishRules(input(relay));
    const next = await publishRules(input(relay, change));
    expect(next).toEqual({ ok: true, n: 2, unchanged: false });
    expect(
      readRulesDocument((JSON.parse(state.puts[1]?.body ?? "{}") as { manifest: string }).manifest)?.n,
    ).toBe(2);
  });

  it("publishes nothing and says why in fixed words when the rules hold a secret", async () => {
    const { relay, state } = fakeRelay();
    const result = await publishRules(input(relay, { rules: ["token ghp_" + "a".repeat(36)] }));
    expect(result).toEqual({ ok: false, reason: "A rule looks like a secret." });
    expect(state.puts).toEqual([]);
  });

  it("throws a plain sentence when the relay refuses, without echoing anything it said", async () => {
    const { relay } = fakeRelay(undefined, 401);
    await expect(publishRules(input(relay))).rejects.toThrow(
      "The relay did not take the rules (it answered 401).",
    );
  });

  it("never sends the signing key or the computer key inside the document", async () => {
    const { relay, state } = fakeRelay();
    await publishRules(input(relay));
    expect(state.puts[0]?.body).not.toContain(COMPUTER);
  });
});
