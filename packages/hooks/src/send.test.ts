import { createServer, type Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { askOffice, sendNote, sendPlan, sendToRelay, PLAN_TIMEOUT_MS, SEND_TIMEOUT_MS } from "./send.ts";

const note = { eventId: "e1", type: "tool_started" };
const servers: Server[] = [];
afterEach(() => {
  for (const server of servers.splice(0)) server.close();
});

/** A tiny stand-in office that answers with `status` after `delayMs`, and records what it received. */
async function fakeOffice(status: number, delayMs = 0) {
  const received: { auth: string | undefined; body: string }[] = [];
  const paths: (string | undefined)[] = [];
  const server = createServer((request, response) => {
    paths.push(request.url);
    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString()));
    request.on("end", () => {
      received.push({ auth: request.headers.authorization, body });
      setTimeout(() => response.writeHead(status).end(), delayMs);
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = address && typeof address === "object" ? address.port : 0;
  return { port, received, paths };
}

describe("sendPlan", () => {
  it("posts the reading with the key to the office's /plan", async () => {
    const office = await fakeOffice(204);
    const limits = { fiveHour: { usedPercent: 42, resetsAt: 1_800_000_000 } };
    expect(await sendPlan(limits, { port: office.port, token: "k".repeat(43) })).toBe("sent");
    expect(office.received).toEqual([{ auth: `Bearer ${"k".repeat(43)}`, body: JSON.stringify(limits) }]);
    expect(office.paths).toEqual(["/plan"]);
  });

  it("gives up after 300 ms, so the status line is never slow", async () => {
    const office = await fakeOffice(204, 10_000);
    const started = Date.now();
    expect(await sendPlan({}, { port: office.port, token: "k" })).toBe("unreachable");
    expect(Date.now() - started).toBeLessThan(PLAN_TIMEOUT_MS + 400);
  });
});

describe("sendNote", () => {
  it("sends the note with the key to the local office", async () => {
    const office = await fakeOffice(202);

    expect(await sendNote(note, { port: office.port, token: "k".repeat(43) })).toBe("sent");
    expect(office.received).toEqual([{ auth: `Bearer ${"k".repeat(43)}`, body: JSON.stringify(note) }]);
  });

  it("gives up after half a second when the office is slow", async () => {
    const office = await fakeOffice(202, 10_000);
    const started = Date.now();

    expect(await sendNote(note, { port: office.port, token: "k" })).toBe("unreachable");
    expect(Date.now() - started).toBeLessThan(SEND_TIMEOUT_MS + 400);
  });

  it("carries on quietly when the office is closed", async () => {
    const office = await fakeOffice(202);
    for (const server of servers.splice(0)) server.close();

    expect(await sendNote(note, { port: office.port, token: "k" })).toBe("unreachable");
  });

  it("carries on quietly when the office refuses the note", async () => {
    const office = await fakeOffice(401);
    expect(await sendNote(note, { port: office.port, token: "wrong" })).toBe("refused");
  });
});

describe("sendToRelay", () => {
  it("posts the note to the relay address with no key of its own", async () => {
    const relay = await fakeOffice(202);

    expect(await sendToRelay(note, `http://127.0.0.1:${String(relay.port)}/notes`)).toBe("sent");
    expect(relay.received).toEqual([{ auth: undefined, body: JSON.stringify(note) }]);
  });

  it("says refused or unreachable, and never throws", async () => {
    const refusing = await fakeOffice(401);
    expect(await sendToRelay(note, `http://127.0.0.1:${String(refusing.port)}/notes`)).toBe("refused");
    expect(await sendToRelay(note, "http://127.0.0.1:1/notes")).toBe("unreachable");
  });
});

/** A stand-in office that replies with a status and an optional JSON body. */
async function replyingOffice(status: number, body?: object) {
  const received: {
    method: string | undefined;
    url: string | undefined;
    auth: string | undefined;
    body: string;
  }[] = [];
  const server = createServer((request, response) => {
    let text = "";
    request.on("data", (chunk: Buffer) => (text += chunk.toString()));
    request.on("end", () => {
      received.push({
        method: request.method,
        url: request.url,
        auth: request.headers.authorization,
        body: text,
      });
      response.writeHead(status).end(body === undefined ? "" : JSON.stringify(body));
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return { port: address && typeof address === "object" ? address.port : 0, received };
}

describe("askOffice", () => {
  it("posts a question with the key and reads the reply", async () => {
    const office = await replyingOffice(201, { id: "q1" });
    const reply = await askOffice(
      { method: "POST", path: "/questions", body: { a: 1 }, timeoutMs: 1_000 },
      { port: office.port, token: "k" },
    );
    expect(reply).toEqual({ status: 201, body: { id: "q1" } });
    expect(office.received[0]).toEqual({
      method: "POST",
      url: "/questions",
      auth: "Bearer k",
      body: '{"a":1}',
    });
  });

  it("reads an empty reply, and never throws when the office is away", async () => {
    const office = await replyingOffice(204);
    expect(
      await askOffice({ method: "GET", path: "/x", timeoutMs: 1_000 }, { port: office.port, token: "k" }),
    ).toEqual({
      status: 204,
      body: undefined,
    });
    expect(
      await askOffice({ method: "GET", path: "/x", timeoutMs: 200 }, { port: 1, token: "k" }),
    ).toBeUndefined();
  });
});
