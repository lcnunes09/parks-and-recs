import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { realRefreshPorts } from "./reporter-refresh-real.ts";

let server: Server | undefined;
afterEach(() => {
  server?.close();
  server = undefined;
});

async function serve(files: Record<string, string>): Promise<string> {
  server = createServer((request, response) => {
    const body = files[request.url ?? ""];
    if (body === undefined) response.writeHead(404).end("no");
    else response.writeHead(200).end(body);
  });
  await new Promise<void>((done) => server?.listen(0, "127.0.0.1", done));
  const address = server.address();
  return `http://127.0.0.1:${String(typeof address === "object" && address !== null ? address.port : 0)}`;
}

describe("the real refresh ports", () => {
  it("fetch, check and replace the installed reporter in one step", async () => {
    const base = await serve({ "/a": '{"x":1}', "/file": "NEW" });
    const folder = mkdtempSync(join(tmpdir(), "real-ports-"));
    writeFileSync(join(folder, "reporter.mjs"), "OLD");
    const ports = realRefreshPorts(folder);

    expect(await ports.fetchJson(`${base}/a`)).toEqual({ x: 1 });
    const bytes = await ports.fetchBytes(`${base}/file`, 100);
    expect(ports.sha256(bytes)).toBe(createHash("sha256").update("NEW").digest("hex"));
    ports.replaceReporter(bytes);
    expect(readFileSync(join(folder, "reporter.mjs"), "utf8")).toBe("NEW");
  });

  it("refuse an answer that is not ok, or too big", async () => {
    const base = await serve({ "/file": "x".repeat(50) });
    const ports = realRefreshPorts(mkdtempSync(join(tmpdir(), "real-ports-")));
    await expect(ports.fetchJson(`${base}/missing`)).rejects.toThrow();
    await expect(ports.fetchBytes(`${base}/file`, 10)).rejects.toThrow();
  });

  it("remember the trust with its new number", () => {
    const folder = mkdtempSync(join(tmpdir(), "real-ports-"));
    const ports = realRefreshPorts(folder);
    const trust = { publicKey: "A".repeat(44), relay: "https://relay.example.dev", n: 3 };
    ports.writeTrust(trust);
    expect(ports.readTrust()).toEqual(trust);
  });
});
