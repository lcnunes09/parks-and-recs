import { createHash } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseTrust, refreshReporter, type RefreshPorts, type Trust } from "./reporter-refresh.ts";
import { loadOrCreateSigningKey, signManifest, type SignedNote } from "./reporter-signing.ts";

const key = loadOrCreateSigningKey(mkdtempSync(join(tmpdir(), "refresh-")));
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const text = (value: string) => new TextEncoder().encode(value);
const RELAY = "https://relay.example.dev";

function fixture(options: {
  trust?: Trust | undefined;
  note?: unknown;
  files?: Record<string, Uint8Array>;
  unreachable?: boolean;
  placeFails?: boolean;
}) {
  const log = { written: [] as Uint8Array[], trust: [] as Trust[], asked: [] as string[], placed: 0 };
  const ports: RefreshPorts = {
    readTrust: () => ("trust" in options ? options.trust : { publicKey: key.publicKey, relay: RELAY, n: 2 }),
    writeTrust: (value) => log.trust.push(value),
    fetchJson: (url) => {
      log.asked.push(url);
      return options.unreachable === true ? Promise.reject(new Error("down")) : Promise.resolve(options.note);
    },
    fetchBytes: (url) => {
      log.asked.push(url);
      const file = options.files?.[url.split("/").at(-1) ?? ""];
      return file === undefined ? Promise.reject(new Error("404")) : Promise.resolve(file);
    },
    sha256: sha,
    replaceReporter: (bytes) => log.written.push(bytes),
    placeRules: () => {
      log.placed += 1;
      if (options.placeFails === true) throw new Error("read-only");
    },
  };
  return { ports, log };
}

const newBundle = text("// the newer reporter");
const signed = (n: number, bytes = newBundle, signer = key): SignedNote =>
  signManifest(signer, { n, sha256: sha(bytes) });

describe("refreshing the reporter at the start of a session", () => {
  it("switches to a newer genuine reporter and remembers its number", async () => {
    const { ports, log } = fixture({ note: signed(3), files: { [sha(newBundle)]: newBundle } });
    expect(await refreshReporter(ports)).toBe("switched");
    expect(log.written).toEqual([newBundle]);
    expect(log.trust).toEqual([{ publicKey: key.publicKey, relay: RELAY, n: 3 }]);
    expect(log.asked[0]).toBe(`${RELAY}/reporter/current`);
  });

  it("keeps what it has when the note is not newer", async () => {
    const { ports, log } = fixture({ note: signed(2), files: { [sha(newBundle)]: newBundle } });
    expect(await refreshReporter(ports)).toBe("kept");
    expect(log.written).toEqual([]);
  });

  it("keeps what it has when the note is signed by someone else", async () => {
    const stranger = loadOrCreateSigningKey(mkdtempSync(join(tmpdir(), "stranger-")));
    const { ports, log } = fixture({
      note: signed(9, newBundle, stranger),
      files: { [sha(newBundle)]: newBundle },
    });
    expect(await refreshReporter(ports)).toBe("kept");
    expect(log.written).toEqual([]);
  });

  it("keeps what it has when the file does not match the signed checksum", async () => {
    const { ports, log } = fixture({
      note: signed(3),
      files: { [sha(newBundle)]: text("// something else") },
    });
    expect(await refreshReporter(ports)).toBe("kept");
    expect(log.written).toEqual([]);
    expect(log.trust).toEqual([]);
  });

  it("keeps what it has when the relay cannot be reached or the file is missing", async () => {
    expect(await refreshReporter(fixture({ unreachable: true }).ports)).toBe("kept");
    const { ports } = fixture({ note: signed(3), files: {} });
    expect(await refreshReporter(ports)).toBe("kept");
  });

  it("keeps what it has when it was never set up with the stable line (no trust remembered)", async () => {
    const { ports, log } = fixture({
      trust: undefined,
      note: signed(3),
      files: { [sha(newBundle)]: newBundle },
    });
    expect(await refreshReporter(ports)).toBe("kept");
    expect(log.asked).toEqual([]);
  });

  it("never throws, even when a port throws at once", async () => {
    const { ports } = fixture({});
    const broken: RefreshPorts = {
      ...ports,
      readTrust: () => {
        throw new Error("disk");
      },
    };
    await expect(refreshReporter(broken)).resolves.toBe("kept");
  });

  it("refuses a file that is too big", async () => {
    const big = new Uint8Array(1_600_000);
    const { ports, log } = fixture({ note: signed(3, big), files: { [sha(big)]: big } });
    expect(await refreshReporter(ports)).toBe("kept");
    expect(log.written).toEqual([]);
  });
});

describe("the remembered trust", () => {
  it("reads a well-formed one", () => {
    expect(parseTrust(JSON.stringify({ publicKey: key.publicKey, relay: RELAY, n: 4 }))).toEqual({
      publicKey: key.publicKey,
      relay: RELAY,
      n: 4,
    });
  });

  it.each([
    "not json",
    JSON.stringify({ publicKey: "a'b", relay: RELAY, n: 4 }),
    JSON.stringify({ publicKey: key.publicKey, relay: "http://relay.dev", n: 4 }),
    JSON.stringify({ publicKey: key.publicKey, relay: RELAY, n: -1 }),
    JSON.stringify({ publicKey: key.publicKey, relay: RELAY }),
  ])("refuses %s", (value) => {
    expect(parseTrust(value)).toBeUndefined();
  });

  it("places or updates the permanent rules line at every session start, whatever happened to the reporter", async () => {
    const switched = fixture({ note: signed(3), files: { [sha(newBundle)]: newBundle } });
    await refreshReporter(switched.ports);
    const notNewer = fixture({ note: signed(2) });
    await refreshReporter(notNewer.ports);
    const down = fixture({ unreachable: true });
    await refreshReporter(down.ports);
    const noTrust = fixture({ trust: undefined });
    await refreshReporter(noTrust.ports);
    expect([switched, notNewer, down, noTrust].map((f) => f.log.placed)).toEqual([1, 1, 1, 1]);
  });

  it("never lets a failure to place the line hold the session up or undo a switch", async () => {
    const { ports, log } = fixture({
      note: signed(3),
      files: { [sha(newBundle)]: newBundle },
      placeFails: true,
    });
    expect(await refreshReporter(ports)).toBe("switched");
    expect(log.trust).toEqual([{ publicKey: key.publicKey, relay: RELAY, n: 3 }]);
  });
});
