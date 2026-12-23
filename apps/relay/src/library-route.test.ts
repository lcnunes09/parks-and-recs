import { describe, expect, it } from "vitest";
import { Mailbox, MemoryShelf } from "./mailbox.ts";
import { handle } from "./relay.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const COMPUTER = "c".repeat(43);
const BASE = "https://relay.example";

function relay() {
  const mailbox = new Mailbox({ shelf: new MemoryShelf(), now: () => Date.parse("2026-12-23T10:00:00Z") });
  const call = (path: string, init: RequestInit = {}) =>
    handle(new Request(`${BASE}${path}`, init), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: COMPUTER,
    });
  return { call };
}
const auth = (key: string) => ({ authorization: `Bearer ${key}`, "content-type": "application/json" });
const agent = (slug = "ios-builder", over: Record<string, unknown> = {}) => ({
  slug,
  name: "iOS builder",
  short: "Builds iPhone apps.",
  description: "Builds and tests iPhone apps.",
  rules: "## Role\nYou build.",
  version: 1,
  changedAt: 1000,
  shared: true,
  projects: ["Pocket game"],
  ...over,
});
const put = (call: ReturnType<typeof relay>["call"], slug: string, body: unknown, key = COMPUTER) =>
  call(`/library/${slug}`, { method: "PUT", headers: auth(key), body: JSON.stringify(body) });
const addressOf = async (call: ReturnType<typeof relay>["call"]) =>
  ((await (await call("/library/address", { headers: auth(READ) })).json()) as { id: string }).id;

describe("PUT /library/<slug> (the owner's computer keeps an agent)", () => {
  it("needs the computer key: cloud, read and unknown keys are refused and nothing is kept", async () => {
    const { call } = relay();
    for (const key of [WRITE, READ, "x".repeat(43)])
      expect((await put(call, "ios-builder", agent(), key)).status).toBe(401);
    const list = await call("/library?after=0", { headers: auth(READ) });
    expect(((await list.json()) as { agents: unknown[] }).agents).toEqual([]);
  });

  it("keeps an agent and lists it to the read key after a cursor", async () => {
    const { call } = relay();
    expect((await put(call, "ios-builder", agent())).status).toBe(200);
    const list = (await (await call("/library?after=0", { headers: auth(READ) })).json()) as {
      agents: { seq: number; record: { slug: string; version: number } }[];
    };
    expect(list.agents).toMatchObject([{ seq: 1, record: { slug: "ios-builder", version: 1 } }]);
    const none = (await (await call("/library?after=1", { headers: auth(READ) })).json()) as {
      agents: unknown[];
    };
    expect(none.agents).toEqual([]);
  });

  it("lets the newest change win and ignores an older one", async () => {
    const { call } = relay();
    await put(
      call,
      "ios-builder",
      agent("ios-builder", { version: 2, changedAt: 2000, rules: "## Role\nNew" }),
    );
    const older = await put(call, "ios-builder", agent("ios-builder", { version: 1, changedAt: 3000 }));
    expect(older.status).toBe(200);
    const list = (await (await call("/library?after=0", { headers: auth(READ) })).json()) as {
      agents: { record: { version: number; rules: string } }[];
    };
    expect(list.agents[0]?.record).toMatchObject({ version: 2, rules: "## Role\nNew" });
  });

  it("refuses a bad record, a slug that does not match, an oversized body and not-json", async () => {
    const { call } = relay();
    expect(
      (await put(call, "ios-builder", agent("ios-builder", { rules: "sk-abcdefghijklmnop" }))).status,
    ).toBe(400);
    expect((await put(call, "other", agent("ios-builder"))).status).toBe(400);
    expect((await put(call, "ios-builder", agent("ios-builder", { rules: "x ".repeat(9000) }))).status).toBe(
      413,
    );
    const broken = await call("/library/ios-builder", {
      method: "PUT",
      headers: auth(COMPUTER),
      body: "{nope",
    });
    expect(broken.status).toBe(400);
  });

  it("holds at most 40 agents", async () => {
    const { call } = relay();
    for (let i = 0; i < 40; i += 1)
      expect((await put(call, `agent-${String(i)}`, agent(`agent-${String(i)}`))).status).toBe(200);
    expect((await put(call, "one-too-many", agent("one-too-many"))).status).toBe(429);
    expect((await put(call, "agent-3", agent("agent-3", { version: 2, changedAt: 5 }))).status).toBe(200);
  });
});

describe("the shared address", () => {
  it("is made once, kept, and given only to the read or computer key", async () => {
    const { call } = relay();
    expect((await call("/library/address")).status).toBe(401);
    expect((await call("/library/address", { headers: auth(WRITE) })).status).toBe(401);
    const first = await addressOf(call);
    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(await addressOf(call)).toBe(first);
  });

  it("is replaced only by the computer key, and the old address stops working", async () => {
    const { call } = relay();
    await put(call, "ios-builder", agent());
    const old = await addressOf(call);
    expect((await call("/library/address", { method: "POST", headers: auth(READ) })).status).toBe(401);
    const replaced = (await (
      await call("/library/address", { method: "POST", headers: auth(COMPUTER) })
    ).json()) as {
      id: string;
    };
    expect(replaced.id).not.toBe(old);
    expect((await call(`/l/${old}/ios-builder`)).status).toBe(404);
    expect((await call(`/l/${replaced.id}/ios-builder`)).status).toBe(200);
  });

  it("serves shared agents as plain text with the version first, and the list for a project", async () => {
    const { call } = relay();
    await put(call, "ios-builder", agent());
    await put(call, "private-one", agent("private-one", { shared: false }));
    const id = await addressOf(call);

    const file = await call(`/l/${id}/ios-builder`);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toContain("text/plain");
    expect(file.headers.get("x-content-type-options")).toBe("nosniff");
    expect(file.headers.get("cache-control")).toBe("no-store");
    expect(file.headers.get("referrer-policy")).toBe("no-referrer");
    expect(await file.text()).toBe("version: 1\n\n## Role\nYou build.\n");

    const index = await (await call(`/l/${id}/index?project=Pocket%20game`)).text();
    expect(index).toContain("ios-builder | iOS builder | v1 | Builds iPhone apps. | recommended");
    expect(index).not.toContain("private-one");
    const indexAnswer = await call(`/l/${id}/index`);
    expect(indexAnswer.headers.get("x-content-type-options")).toBe("nosniff");
    expect(indexAnswer.headers.get("cache-control")).toBe("no-store");
    expect((await call(`/l/${id}/nobody`)).headers.get("cache-control")).toBe("no-store");
    const other = await (await call(`/l/${id}/index?project=Elsewhere`)).text();
    expect(other).toContain("ios-builder | iOS builder | v1 | Builds iPhone apps.");
    expect(other).not.toContain("recommended");
  });

  it("answers a plain not found for a wrong address, an unshared agent, an unknown agent and other methods", async () => {
    const { call } = relay();
    await put(call, "private-one", agent("private-one", { shared: false }));
    const id = await addressOf(call);
    for (const path of [
      `/l/${"0".repeat(32)}/private-one`,
      `/l/${id}/private-one`,
      `/l/${id}/nobody`,
      `/l/${id}/Bad%20Slug`,
    ]) {
      const answer = await call(path);
      expect(answer.status, path).toBe(404);
      expect(await answer.text()).toBe("not found");
    }
    expect((await call(`/l/${id}/index`, { method: "POST", headers: auth(COMPUTER) })).status).toBe(404);
  });
});
