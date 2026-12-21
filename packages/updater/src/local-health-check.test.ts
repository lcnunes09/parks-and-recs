import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { LocalHealthCheck, START_WAIT_MS } from "./system-adapters.ts";

const servers: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await new Promise((resolve) => server.close(resolve));
});

/** A pretend office that answers /health with this body. */
async function officeAnswering(body: string): Promise<number> {
  const server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "application/json" }).end(body);
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return typeof address === "object" && address !== null ? address.port : 0;
}

describe("LocalHealthCheck", () => {
  it("is healthy when the version it started is the one answering", async () => {
    const port = await officeAnswering(JSON.stringify({ status: "ok", version: "v1.1.0" }));
    expect(await new LocalHealthCheck(port, 1_500).check("v1.1.0")).toEqual({ kind: "healthy" });
  });

  it("Another office on the port: names the version that answers instead", async () => {
    const port = await officeAnswering(JSON.stringify({ status: "ok", version: "dev" }));
    expect(await new LocalHealthCheck(port, 1_500).check("v1.1.0")).toEqual({
      kind: "other",
      version: "dev",
    });
  });

  it("accepts an older office that does not say its version", async () => {
    const port = await officeAnswering(JSON.stringify({ status: "ok" }));
    expect(await new LocalHealthCheck(port, 1_500).check("v1.0.0")).toEqual({ kind: "healthy" });
  });

  it("only ever shows a plain version word, never other text from the port", async () => {
    const port = await officeAnswering(JSON.stringify({ status: "ok", version: "evil\nline" }));
    expect(await new LocalHealthCheck(port, 1_500).check("v1.1.0")).toEqual({
      kind: "other",
      version: "an unknown version",
    });
  });

  it("is down when nothing answers in time", async () => {
    const port = await officeAnswering("");
    await new Promise((resolve) => servers[0]?.close(resolve));
    servers.splice(0);
    expect(await new LocalHealthCheck(port, 1_500).check("v1.1.0")).toEqual({ kind: "down" });
  });

  it("waits long enough for a slow computer: starts of 22 to 37 seconds were seen on a busy WSL machine", () => {
    expect(START_WAIT_MS).toBeGreaterThanOrEqual(90_000);
  });

  it("stops waiting as soon as the service says it already failed", async () => {
    const port = await officeAnswering("");
    await new Promise((resolve) => servers[0]?.close(resolve));
    servers.splice(0);
    const started = Date.now();
    const answer = await new LocalHealthCheck(port, 60_000, () => Promise.resolve(true)).check("v1.1.0");
    expect(answer).toEqual({ kind: "down" });
    expect(Date.now() - started).toBeLessThan(5_000);
  });

  it("keeps waiting while the service has not failed", async () => {
    const port = await officeAnswering(JSON.stringify({ status: "ok", version: "v1.1.0" }));
    const answer = await new LocalHealthCheck(port, 1_500, () => Promise.resolve(false)).check("v1.1.0");
    expect(answer).toEqual({ kind: "healthy" });
  });
});
