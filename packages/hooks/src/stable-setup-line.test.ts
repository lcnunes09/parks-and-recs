import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { loadOrCreateSigningKey, signManifest, type SigningKey } from "./reporter-signing.ts";
import { stableSetupLine } from "./stable-setup-line.ts";

const run = promisify(execFile);

const keyFolder = () => mkdtempSync(join(tmpdir(), "line-key-"));
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

describe("the stable setup line: what it accepts", () => {
  const key = loadOrCreateSigningKey(keyFolder());

  it("is the same line every time for the same address and key", () => {
    expect(stableSetupLine("https://relay.example.dev", key.publicKey)).toBe(
      stableSetupLine("https://relay.example.dev/", key.publicKey),
    );
  });

  it("does not hold a checksum, so a new reporter cannot change it", () => {
    expect(stableSetupLine("https://relay.example.dev", key.publicKey)).not.toMatch(/[0-9a-f]{64}/);
  });

  it.each(["http://relay.example.dev", "https://x.dev/$(id)", "https://x.dev; rm -rf /", "relay.dev", ""])(
    "refuses the address %j",
    (address) => {
      expect(() => stableSetupLine(address, key.publicKey)).toThrow();
    },
  );

  it.each(["", "a'b", "key with spaces", "$(id)AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"])(
    "refuses the key %j",
    (publicKey) => {
      expect(() => stableSetupLine("https://relay.example.dev", publicKey)).toThrow();
    },
  );

  it("has no single quote inside, so the shell cannot be confused by it", () => {
    const line = stableSetupLine("https://relay.example.dev", key.publicKey);
    const inside = line.slice(line.indexOf("'") + 1, line.lastIndexOf("'"));
    expect(inside).not.toContain("'");
  });
});

/** A fake relay on this computer: serves whatever the test sets up, so the real line runs against it. */
describe("the stable setup line: running it", () => {
  const key = loadOrCreateSigningKey(keyFolder());
  let server: Server | undefined;

  afterEach(() => {
    server?.close();
    server = undefined;
  });

  const bundle = (marker: string) =>
    `import { writeFileSync } from "node:fs";\n` +
    `if (process.argv[2] === "install") writeFileSync(${JSON.stringify(marker)}, ` +
    `[process.env.PARKS_TRUST_KEY, process.env.PARKS_TRUST_RELAY, process.env.PARKS_TRUST_BUILD].join("|"));\n`;

  async function runLine(options: {
    current?: unknown;
    files?: Record<string, string>;
    unreachable?: boolean;
  }) {
    const folder = mkdtempSync(join(tmpdir(), "line-run-"));
    const marker = join(folder, "installed.txt");
    const files = options.files ?? {};
    server = createServer((request, response) => {
      const path = request.url ?? "";
      if (path === "/reporter/current" && options.current !== undefined) {
        response.writeHead(200).end(JSON.stringify(options.current));
      } else if (path.startsWith("/reporter/") && files[path.slice(10)] !== undefined) {
        response.writeHead(200).end(files[path.slice(10)]);
      } else response.writeHead(404).end("not found");
    });
    await new Promise<void>((done) => server?.listen(0, "127.0.0.1", done));
    const address = server.address();
    const port = typeof address === "object" && address !== null ? address.port : 0;
    const relay = options.unreachable === true ? "http://127.0.0.1:9" : `http://127.0.0.1:${String(port)}`;
    const line = stableSetupLine(relay, key.publicKey, { allowLoopback: true });
    const { stdout } = await run("sh", ["-c", line], {
      env: { PATH: process.env.PATH, TMPDIR: folder, NO_PROXY: "*", no_proxy: "*" },
    });
    return {
      stdout,
      relay,
      marker,
      installed: existsSync(marker) ? readFileSync(marker, "utf8") : undefined,
    };
  }

  const genuine = (signer: SigningKey, text: string, n: number) => ({
    current: signManifest(signer, { n, sha256: sha(text) }),
    files: { [sha(text)]: text },
  });

  it("installs a genuine reporter and hands the installer the key, address and number", async () => {
    const folder = mkdtempSync(join(tmpdir(), "marker-"));
    const text = bundle(join(folder, "m"));
    const result = await runLine(genuine(key, text, 3));
    expect(readFileSync(join(folder, "m"), "utf8")).toBe(`${key.publicKey}|${result.relay}|3`);
  });

  it("installs nothing from a note signed by someone else, and says why", async () => {
    const stranger = loadOrCreateSigningKey(keyFolder());
    const folder = mkdtempSync(join(tmpdir(), "marker-"));
    const text = bundle(join(folder, "m"));
    const result = await runLine(genuine(stranger, text, 3));
    expect(existsSync(join(folder, "m"))).toBe(false);
    expect(result.stdout).toContain("does not match your key");
  });

  it("installs nothing when the file does not match the signed checksum", async () => {
    const folder = mkdtempSync(join(tmpdir(), "marker-"));
    const text = bundle(join(folder, "m"));
    const note = signManifest(key, { n: 4, sha256: sha(text) });
    const result = await runLine({ current: note, files: { [sha(text)]: `${text}// tampered` } });
    expect(existsSync(join(folder, "m"))).toBe(false);
    expect(result.stdout).toContain("does not match the checksum");
  });

  it("installs nothing when the signed words were changed", async () => {
    const folder = mkdtempSync(join(tmpdir(), "marker-"));
    const text = bundle(join(folder, "m"));
    const note = signManifest(key, { n: 4, sha256: sha(text) });
    const result = await runLine({
      current: { ...note, manifest: note.manifest.replace('"n":4', '"n":9') },
      files: { [sha(text)]: text },
    });
    expect(existsSync(join(folder, "m"))).toBe(false);
    expect(result.stdout).toContain("does not match your key");
  });

  it("starts normally with one plain line when the relay cannot be reached", async () => {
    const result = await runLine({ unreachable: true });
    expect(result.installed).toBeUndefined();
    expect(result.stdout).toContain("could not be reached");
  });

  it("says plainly when the relay has no current reporter yet", async () => {
    const result = await runLine({});
    expect(result.installed).toBeUndefined();
    expect(result.stdout).toContain("no current reporter");
  });
});
