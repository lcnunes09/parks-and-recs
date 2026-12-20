import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { publishSigned, type RelayCalls } from "./publish-signed.ts";
import { verifySignedNote } from "./reporter-signing.ts";

const HASH = "a".repeat(64);
const RELAY = "https://relay.example.dev";
const COMPUTER_KEY = "c".repeat(43);

function fakeRelay(options: { currentN?: number; currentHash?: string; refuse?: "bundle" | "note" } = {}) {
  const puts: { path: string; body: string; key: string }[] = [];
  const calls: RelayCalls = {
    put: (path, body, key) => {
      puts.push({ path, body, key });
      if (options.refuse === "bundle" && path === `/reporter/${HASH}`) return Promise.resolve(500);
      if (options.refuse === "note" && path === "/reporter/current") return Promise.resolve(409);
      return Promise.resolve(201);
    },
    get: (path) =>
      path === "/reporter/current" && options.currentN !== undefined
        ? Promise.resolve(
            JSON.stringify({
              manifest: JSON.stringify({
                v: 1,
                n: options.currentN,
                sha256: options.currentHash ?? "b".repeat(64),
              }),
              signature: "c2ln",
            }),
          )
        : Promise.resolve(undefined),
  };
  return { calls, puts };
}

const publish = (relay: ReturnType<typeof fakeRelay>, folder = mkdtempSync(join(tmpdir(), "publish-"))) =>
  publishSigned({
    relayUrl: RELAY,
    computerKey: COMPUTER_KEY,
    hash: HASH,
    bundle: "// reporter",
    keyFolder: folder,
    relay: relay.calls,
  }).then((result) => ({ result, folder }));

describe("publishSigned", () => {
  it("puts the file, then a note signed for it, numbered after the one online", async () => {
    const relay = fakeRelay({ currentN: 4 });
    const { result } = await publish(relay);
    expect(relay.puts.map((put) => put.path)).toEqual([`/reporter/${HASH}`, "/reporter/current"]);
    const note = JSON.parse(relay.puts[1]?.body ?? "{}") as unknown;
    expect(verifySignedNote(note, { publicKey: result.publicKey, haveNumber: 4 })).toEqual({
      ok: true,
      n: 5,
      sha256: HASH,
    });
    expect(result.n).toBe(5);
  });

  it("starts at 1 when no note is online yet", async () => {
    const { result } = await publish(fakeRelay());
    expect(result.n).toBe(1);
  });

  it("sends your computer key to the relay only as the sign-in header value, never inside a note", async () => {
    const relay = fakeRelay();
    await publish(relay);
    expect(relay.puts.every((put) => put.key === COMPUTER_KEY)).toBe(true);
    expect(relay.puts.some((put) => put.body.includes(COMPUTER_KEY))).toBe(false);
  });

  it("never sends the private signing key anywhere", async () => {
    const relay = fakeRelay();
    const { folder } = await publish(relay);
    const secret = readFileSync(join(folder, "reporter-signing.key"), "utf8");
    const body = secret.replace(/-----[A-Z ]+-----|\s/g, "");
    expect(relay.puts.some((put) => put.body.includes(body))).toBe(false);
  });

  it("says a new key was made the first time, and the same key afterwards", async () => {
    const folder = mkdtempSync(join(tmpdir(), "publish-"));
    const first = await publish(fakeRelay(), folder);
    const second = await publish(fakeRelay({ currentN: 1 }), folder);
    expect(first.result.keyCreated).toBe(true);
    expect(second.result.keyCreated).toBe(false);
    expect(second.result.publicKey).toBe(first.result.publicKey);
  });

  it("gives the stable line for this address and key", async () => {
    const { result } = await publish(fakeRelay());
    expect(result.line).toContain(RELAY);
    expect(result.line).toContain(result.publicKey);
    expect(result.line).not.toContain(HASH);
  });

  it("stops with a plain reason when the relay refuses the file or the note", async () => {
    await expect(publish(fakeRelay({ refuse: "bundle" }))).rejects.toThrow(/did not take the file/);
    await expect(publish(fakeRelay({ refuse: "note" }))).rejects.toThrow(/did not take the signed note/);
  });

  it("does not put the signed note online when the file did not go up", async () => {
    const relay = fakeRelay({ refuse: "bundle" });
    await publish(relay).catch(() => undefined);
    expect(relay.puts.map((put) => put.path)).toEqual([`/reporter/${HASH}`]);
  });

  it("changes nothing online when the note already names this exact reporter", async () => {
    const folder = mkdtempSync(join(tmpdir(), "publish-"));
    await publish(fakeRelay(), folder);
    const relay = fakeRelay({ currentN: 6, currentHash: HASH });
    const { result } = await publish(relay, folder);
    expect(relay.puts).toEqual([]);
    expect(result.unchanged).toBe(true);
    expect(result.n).toBe(6);
  });

  it("puts a new note online when the reporter changed", async () => {
    const folder = mkdtempSync(join(tmpdir(), "publish-"));
    await publish(fakeRelay(), folder);
    const { result } = await publish(fakeRelay({ currentN: 6 }), folder);
    expect(result.unchanged).toBe(false);
    expect(result.n).toBe(7);
  });
});
