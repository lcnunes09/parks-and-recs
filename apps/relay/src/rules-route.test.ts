import { describe, expect, it } from "vitest";
import { Mailbox, MemoryShelf } from "./mailbox.ts";
import { handle } from "./relay.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const COMPUTER = "c".repeat(43);

function relay() {
  const mailbox = new Mailbox({ shelf: new MemoryShelf(), now: () => Date.parse("2026-12-26T10:00:00Z") });
  const call = (path: string, init: RequestInit = {}) =>
    handle(new Request(`https://relay.example${path}`, init), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: COMPUTER,
    });
  return { call };
}

const document = (n: number, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    v: 1,
    n,
    guide: 9,
    signedAt: "2026-12-26T01:00:00.000Z",
    rules: ["Never merge."],
    library: null,
    ...extra,
  });
const signed = (n: number, extra: Record<string, unknown> = {}) => ({
  manifest: document(n, extra),
  signature: "c2ln",
});
const put = (body: unknown, key = COMPUTER) => ({
  method: "PUT",
  headers: { authorization: `Bearer ${key}` },
  body: typeof body === "string" ? body : JSON.stringify(body),
});
const get = (key?: string) => (key === undefined ? {} : { headers: { authorization: `Bearer ${key}` } });

describe("the signed rules route (/rules/current)", () => {
  it("keeps what the owner's computer puts in and serves it back exactly as it was put", async () => {
    const { call } = relay();
    const note = signed(1);
    expect((await call("/rules/current", put(note))).status).toBe(201);
    const answer = await call("/rules/current", get(WRITE));
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual(note);
  });

  it.each([
    ["the cloud key (added by the cloud network)", WRITE],
    ["the read key (the office)", READ],
    ["the computer key", COMPUTER],
  ])("serves the rules to a sender with %s", async (_name, key) => {
    const { call } = relay();
    await call("/rules/current", put(signed(1)));
    expect((await call("/rules/current", get(key))).status).toBe(200);
  });

  it("answers nothing about the rules or the library address without a key", async () => {
    const { call } = relay();
    await call("/rules/current", put(signed(1, { library: "https://relay.example/l/abc" })));
    for (const init of [get(), get("x".repeat(43)), get("")]) {
      const answer = await call("/rules/current", init);
      expect(answer.status).toBe(401);
      expect(await answer.text()).toBe("not allowed");
    }
  });

  it("answers 404 with a key until the owner has published", async () => {
    expect((await relay().call("/rules/current", get(WRITE))).status).toBe(404);
  });

  it("only the owner's computer may publish; the current rules stay unchanged", async () => {
    const { call } = relay();
    await call("/rules/current", put(signed(1)));
    expect((await call("/rules/current", put(signed(2), WRITE))).status).toBe(401);
    expect((await call("/rules/current", put(signed(2), READ))).status).toBe(401);
    expect((await call("/rules/current", { method: "PUT", body: JSON.stringify(signed(2)) })).status).toBe(
      401,
    );
    expect(await (await call("/rules/current", get(READ))).json()).toEqual(signed(1));
  });

  it("refuses a number that does not go up, so older rules cannot replace newer ones", async () => {
    const { call } = relay();
    await call("/rules/current", put(signed(5)));
    expect((await call("/rules/current", put(signed(5)))).status).toBe(409);
    expect((await call("/rules/current", put(signed(4)))).status).toBe(409);
    expect((await call("/rules/current", put(signed(6)))).status).toBe(201);
  });

  it.each([
    ["not JSON", "nope"],
    ["not a signed note", { hello: "x" }],
    ["an empty signature", { manifest: document(1), signature: "" }],
    ["rules over the bounds", signed(1, { rules: ["x".repeat(1_201)] })],
    ["an extra field in the rules", signed(1, { extra: "x" })],
  ])("refuses %s", async (_name, body) => {
    const { call } = relay();
    expect((await call("/rules/current", put(body))).status).toBe(400);
    expect((await call("/rules/current", get(READ))).status).toBe(404);
  });

  it("refuses a body that is too big", async () => {
    const { call } = relay();
    expect((await call("/rules/current", put("x".repeat(20_000)))).status).toBe(413);
  });

  it("answers only GET and PUT", async () => {
    const { call } = relay();
    expect(
      (await call("/rules/current", { method: "POST", headers: { authorization: `Bearer ${COMPUTER}` } }))
        .status,
    ).toBe(404);
    expect((await call("/rules/other", get(READ))).status).toBe(404);
  });
});
