import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GUIDE_VERSION, STANDING_RULES, readRulesDocument } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { createRulesPublisher, relayRulesCalls } from "./publish-rules-office.ts";

const COMPUTER = "c".repeat(43);
const URL_ = "https://relay.example";
const ADDRESS = `${URL_}/l/0123456789abcdef0123456789abcdef`;

interface Call {
  readonly method: string;
  readonly url: string;
  readonly auth: string | null;
  readonly body?: string;
}

/** A tiny fake relay that keeps what it is given, like the real route. */
function fakeRelay(options: { down?: boolean; refuse?: number } = {}) {
  const calls: Call[] = [];
  let kept: string | undefined;
  const doFetch = (url: string, init: RequestInit = {}): Promise<Response> => {
    const method = init.method ?? "GET";
    const headers = new Headers(init.headers);
    calls.push({
      method,
      url,
      auth: headers.get("authorization"),
      ...(typeof init.body === "string" ? { body: init.body } : {}),
    });
    if (options.down === true) return Promise.reject(new Error("offline"));
    if (method === "PUT") {
      if (options.refuse !== undefined)
        return Promise.resolve(new Response("no", { status: options.refuse }));
      kept = init.body as string;
      return Promise.resolve(new Response("", { status: 201 }));
    }
    return Promise.resolve(kept === undefined ? new Response("", { status: 404 }) : new Response(kept));
  };
  return { calls, doFetch: doFetch as typeof fetch, kept: () => kept };
}

const make = (relay: ReturnType<typeof fakeRelay>) =>
  createRulesPublisher({
    calls: relayRulesCalls({ url: URL_ }, relay.doFetch),
    computerKey: COMPUTER,
    keyFolder: mkdtempSync(join(tmpdir(), "relay-rules-")),
    now: () => new Date("2026-12-26T18:30:00.000Z"),
  });

describe("the office's rules publisher", () => {
  it("publishes the office's single list, the guide version and the library address, with the computer key", async () => {
    const relay = fakeRelay();
    const result = await make(relay).publish(ADDRESS);
    expect(result).toBe("published");
    const put = relay.calls.find((call) => call.method === "PUT");
    expect(put?.url).toBe(`${URL_}/rules/current`);
    expect(put?.auth).toBe(`Bearer ${COMPUTER}`);
    const document = readRulesDocument((JSON.parse(relay.kept() ?? "{}") as { manifest: string }).manifest);
    expect(document).toMatchObject({ guide: GUIDE_VERSION, rules: [...STANDING_RULES], library: ADDRESS });
  });

  it("takes its text from nothing but the list: the document holds no key", async () => {
    const relay = fakeRelay();
    await make(relay).publish(ADDRESS);
    expect(relay.kept()).not.toContain(COMPUTER);
  });

  it("does not put again when nothing changed, so starting the office many times never raises the number", async () => {
    const relay = fakeRelay();
    const publisher = make(relay);
    expect(await publisher.publish(ADDRESS)).toBe("published");
    expect(await publisher.publish(ADDRESS)).toBe("unchanged");
    expect(relay.calls.filter((call) => call.method === "PUT")).toHaveLength(1);
  });

  it("publishes again when the library address is replaced, so projects never read a stale address", async () => {
    const relay = fakeRelay();
    const publisher = make(relay);
    await publisher.publish(ADDRESS);
    expect(await publisher.publish(`${URL_}/l/ffffffffffffffffffffffffffffffff`)).toBe("published");
  });

  it("publishes with no library address when told there is none (null)", async () => {
    const relay = fakeRelay();
    await make(relay).publish(null);
    expect(
      readRulesDocument((JSON.parse(relay.kept() ?? "{}") as { manifest: string }).manifest)?.library,
    ).toBeNull();
  });

  it("keeps the address online when it is asked to publish with the address unknown (undefined)", async () => {
    const relay = fakeRelay();
    const publisher = make(relay);
    await publisher.publish(ADDRESS);
    expect(await publisher.publish(undefined)).toBe("unchanged");
  });

  it("carries the branch-naming rule and the current guide version, as the fetched text (branch-naming task 3.2)", async () => {
    const relay = fakeRelay();
    await make(relay).publish(ADDRESS);
    const document = readRulesDocument((JSON.parse(relay.kept() ?? "{}") as { manifest: string }).manifest);
    expect(document?.rules.join("\n")).toContain("branches named `<type>/<topic>`");
    expect(document?.guide).toBe(GUIDE_VERSION);
  });

  it("never throws and says why in a fixed word when the relay is down or refuses", async () => {
    expect(await make(fakeRelay({ down: true })).publish(ADDRESS)).toBe("unreachable");
    expect(await make(fakeRelay({ refuse: 401 })).publish(ADDRESS)).toBe("refused");
  });

  it("runs one publish at a time, so two quick calls make one put", async () => {
    const relay = fakeRelay();
    const publisher = make(relay);
    await Promise.all([publisher.publish(ADDRESS), publisher.publish(ADDRESS)]);
    expect(relay.calls.filter((call) => call.method === "PUT")).toHaveLength(1);
  });
});

describe("the relay calls", () => {
  it("answers status 0 when the relay cannot be reached, and sends the key only to the relay's own address", async () => {
    const relay = fakeRelay({ down: true });
    const calls = relayRulesCalls({ url: URL_ }, relay.doFetch);
    expect(await calls.get("/rules/current", COMPUTER)).toEqual({ status: 0 });
    expect(await calls.put("/rules/current", "x", COMPUTER)).toBe(0);
    expect(relay.calls.every((call) => call.url.startsWith(`${URL_}/`))).toBe(true);
  });

  it("asks for no redirect to be followed", async () => {
    const seen: (RequestInit | undefined)[] = [];
    const doFetch = ((_url: string, init?: RequestInit) => {
      seen.push(init);
      return Promise.resolve(new Response("", { status: 404 }));
    }) as typeof fetch;
    await relayRulesCalls({ url: URL_ }, doFetch).get("/rules/current", COMPUTER);
    expect(seen[0]?.redirect).toBe("error");
  });
});
