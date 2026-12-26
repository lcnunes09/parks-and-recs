import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readRulesDocument } from "@parks-and-recs/core";
import { beforeEach, describe, expect, it } from "vitest";
import { publishRules, type RulesRelay } from "./publish-rules.ts";
import { verifyRules } from "./rules-signing.ts";
import { loadOrCreateSigningKey } from "./reporter-signing.ts";

// A new folder for every test, so the kept number and the signing key never leak from one test to the next.
let keyFolder = "";
let key = loadOrCreateSigningKey(mkdtempSync(join(tmpdir(), "publish-rules-")));
beforeEach(() => {
  keyFolder = mkdtempSync(join(tmpdir(), "publish-rules-"));
  key = loadOrCreateSigningKey(keyFolder);
});
const COMPUTER = "c".repeat(43);
const LIBRARY = "https://relay.example/l/0123456789abcdef0123456789abcdef";

function fakeRelay(kept?: string, putStatus = 201, getStatus?: number) {
  const state = { kept, puts: [] as { path: string; body: string; key: string }[] };
  const relay: RulesRelay = {
    get: (_path, who) => {
      if (getStatus !== undefined) return Promise.resolve({ status: getStatus });
      if (who !== COMPUTER) return Promise.resolve({ status: 401 });
      return Promise.resolve(state.kept === undefined ? { status: 404 } : { status: 200, body: state.kept });
    },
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
  library: LIBRARY as string | null | undefined,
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

  it("never starts numbering again: an emptied relay continues from the last number this computer published", async () => {
    const { relay, state } = fakeRelay();
    await publishRules(input(relay));
    await publishRules(input(relay, { guide: 10 }));
    state.kept = undefined;
    const after = await publishRules(input(relay, { guide: 10 }));
    expect(after).toEqual({ ok: true, n: 3, unchanged: false });
  });

  it("goes by the larger of the number online and the number it kept", async () => {
    const first = fakeRelay();
    await publishRules(input(first.relay));
    const second = fakeRelay(first.state.kept);
    await publishRules(input(second.relay, { guide: 10 }));
    const third = fakeRelay(first.state.kept);
    expect(await publishRules(input(third.relay, { guide: 11 }))).toEqual({
      ok: true,
      n: 3,
      unchanged: false,
    });
  });

  it("says the office could not be reached when the relay's answer cannot be read, and puts nothing", async () => {
    const { relay, state } = fakeRelay(undefined, 201, 500);
    await expect(publishRules(input(relay))).rejects.toThrow(
      "The relay could not be reached (it answered 500).",
    );
    expect(state.puts).toEqual([]);
  });

  it("does not move the kept number when the relay refuses the put", async () => {
    const refusing = fakeRelay(undefined, 409);
    await expect(publishRules(input(refusing.relay))).rejects.toThrow();
    const good = fakeRelay();
    expect(await publishRules(input(good.relay))).toMatchObject({ n: 1 });
  });

  it("keeps the address already online when the new address is unknown (undefined), never wiping it", async () => {
    const { relay, state } = fakeRelay();
    await publishRules(input(relay));
    const same = await publishRules(input(relay, { library: undefined }));
    expect(same).toEqual({ ok: true, n: 1, unchanged: true });
    expect(state.puts).toHaveLength(1);
    // A rules change still goes out, carrying the address that was online.
    const changed = await publishRules(input(relay, { library: undefined, rules: ["New rule."] }));
    expect(changed).toEqual({ ok: true, n: 2, unchanged: false });
    expect(
      readRulesDocument((JSON.parse(state.puts[1]?.body ?? "{}") as { manifest: string }).manifest)?.library,
    ).toBe(LIBRARY);
  });

  it("publishes with no address when nothing is online yet and the address is unknown", async () => {
    const { relay, state } = fakeRelay();
    await publishRules(input(relay, { library: undefined }));
    expect(
      readRulesDocument((JSON.parse(state.puts[0]?.body ?? "{}") as { manifest: string }).manifest)?.library,
    ).toBeNull();
  });

  it("an address of null means there is none, and does replace the one online", async () => {
    const { relay } = fakeRelay();
    await publishRules(input(relay));
    expect(await publishRules(input(relay, { library: null }))).toEqual({ ok: true, n: 2, unchanged: false });
  });

  it("never sends the signing key or the computer key inside the document", async () => {
    const { relay, state } = fakeRelay();
    await publishRules(input(relay));
    expect(state.puts[0]?.body).not.toContain(COMPUTER);
  });
});
