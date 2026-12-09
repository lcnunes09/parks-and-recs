import { describe, expect, it } from "vitest";
import { Mailbox, MemoryShelf } from "./mailbox.ts";
import { handle } from "./relay.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const COMPUTER = "c".repeat(43);
const JOIN = "j".repeat(43);
const BASE = "https://relay.example";
const PUBLIC_KEY = "p".repeat(43);
const ID = "a1b2c3d4e5f60718293a4b5c6d7e8f90";

function relay(options: { joinKey?: string } = {}) {
  let now = Date.parse("2026-12-08T10:00:00Z");
  const mailbox = new Mailbox({ shelf: new MemoryShelf(), now: () => now });
  const call = (path: string, init: RequestInit = {}) =>
    handle(new Request(`${BASE}${path}`, init), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: COMPUTER,
      ...("joinKey" in options ? { joinKey: options.joinKey ?? "" } : { joinKey: JOIN }),
    });
  return { call, later: (ms: number) => (now += ms) };
}
type Call = ReturnType<typeof relay>["call"];

const send = (method: string, body: unknown, key: string) => ({
  method,
  headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
  body: JSON.stringify(body),
});
const get = (key: string) => ({ headers: { authorization: `Bearer ${key}` } });
const knock = (call: Call, id = ID, name = "Work-PC", key = JOIN) =>
  call("/join", send("POST", { id, name, publicKey: PUBLIC_KEY }, key));
const statusOf = async (call: Call, id = ID) =>
  (await (await call(`/join/${id}`, get(JOIN))).json()) as { status: string; sealed?: string };

describe("the relay's join routes", () => {
  it("takes a knock with the join key and says it is waiting", async () => {
    const { call } = relay();

    expect((await knock(call)).status).toBe(202);
    expect(await statusOf(call)).toEqual({ status: "waiting" });
  });

  it("refuses a knock with any other key, or none", async () => {
    const { call } = relay();

    for (const key of [READ, COMPUTER, WRITE, "x".repeat(43), ""])
      expect((await knock(call, ID, "Work-PC", key)).status).toBe(401);
    expect((await call("/join", { method: "POST", body: "{}" })).status).toBe(401);
  });

  it("refuses everything when the relay has no join key (an office that does not share)", async () => {
    const { call } = relay({ joinKey: "" });

    expect((await knock(call, ID, "Work-PC", "")).status).toBe(401);
  });

  it("refuses a computer name the office cannot use, and a public key that is not one", async () => {
    const { call } = relay();

    expect((await knock(call, ID, "Work PC; drop")).status).toBe(400);
    expect(
      (await call("/join", send("POST", { id: ID, name: "Work-PC", publicKey: "short" }, JOIN))).status,
    ).toBe(400);
    expect((await knock(call, "not-an-id")).status).toBe(400);
  });

  it("lets only five requests wait, so a stranger with the code cannot flood the owner", async () => {
    const { call } = relay();
    for (let i = 0; i < 5; i += 1) expect((await knock(call, ID.slice(0, -1) + String(i))).status).toBe(202);

    expect((await knock(call, ID.slice(0, -1) + "9")).status).toBe(429);
  });

  it("does not take the same request twice", async () => {
    const { call } = relay();
    await knock(call);

    expect((await knock(call)).status).toBe(409);
  });

  it("lists requests for the read key only, with the name and public key but never an answer", async () => {
    const { call } = relay();
    await knock(call);

    expect((await call("/join?after=0", get(COMPUTER))).status).toBe(401);
    expect((await call("/join?after=0", get(JOIN))).status).toBe(401);
    const listed = (await (await call("/join?after=0", get(READ))).json()) as {
      joins: { seq: number; join: { id: string; name: string; publicKey: string; status: string } }[];
    };
    expect(listed.joins).toHaveLength(1);
    expect(listed.joins[0]?.join).toMatchObject({
      id: ID,
      name: "Work-PC",
      publicKey: PUBLIC_KEY,
      status: "waiting",
    });
  });

  it("takes the owner's approval only from the computer key, and hands the sealed keys to the one who asked", async () => {
    const { call } = relay();
    await knock(call);
    const answer = { status: "approved", sealed: "s".repeat(120) };

    expect((await call(`/join/${ID}`, send("PUT", answer, READ))).status).toBe(401);
    expect((await call(`/join/${ID}`, send("PUT", answer, JOIN))).status).toBe(401);
    expect((await call(`/join/${ID}`, send("PUT", answer, COMPUTER))).status).toBe(200);
    expect(await statusOf(call)).toEqual({ status: "approved", sealed: answer.sealed });
  });

  it("keeps a refusal, with no keys", async () => {
    const { call } = relay();
    await knock(call);

    await call(`/join/${ID}`, send("PUT", { status: "refused" }, COMPUTER));

    expect(await statusOf(call)).toEqual({ status: "refused" });
  });

  it("does not let an approval arrive without sealed keys, nor a refusal carry any", async () => {
    const { call } = relay();
    await knock(call);

    expect((await call(`/join/${ID}`, send("PUT", { status: "approved" }, COMPUTER))).status).toBe(400);
    expect(
      (await call(`/join/${ID}`, send("PUT", { status: "refused", sealed: "x".repeat(100) }, COMPUTER)))
        .status,
    ).toBe(400);
  });

  it("answers a request only once", async () => {
    const { call } = relay();
    await knock(call);
    await call(`/join/${ID}`, send("PUT", { status: "refused" }, COMPUTER));

    expect(
      (await call(`/join/${ID}`, send("PUT", { status: "approved", sealed: "s".repeat(120) }, COMPUTER)))
        .status,
    ).toBe(409);
  });

  it("answers 404 for a request it never heard of", async () => {
    const { call } = relay();

    expect((await call(`/join/${ID}`, get(JOIN))).status).toBe(404);
    expect((await call(`/join/${ID}`, send("PUT", { status: "refused" }, COMPUTER))).status).toBe(404);
  });

  it("lets a request lapse after a day, and then it cannot be approved", async () => {
    const { call, later } = relay();
    await knock(call);

    later(24 * 3_600_000 + 1_000);

    expect(await statusOf(call)).toEqual({ status: "expired" });
    expect(
      (await call(`/join/${ID}`, send("PUT", { status: "approved", sealed: "s".repeat(120) }, COMPUTER)))
        .status,
    ).toBe(409);
  });

  it("frees the waiting places when requests lapse", async () => {
    const { call, later } = relay();
    for (let i = 0; i < 5; i += 1) await knock(call, ID.slice(0, -1) + String(i));
    later(24 * 3_600_000 + 1_000);

    expect((await knock(call, ID.slice(0, -1) + "9")).status).toBe(202);
  });

  it("never repeats a code, key or sealed text in what it says about a refusal", async () => {
    const { call } = relay();
    const response = await knock(call, ID, "Work-PC", "bad-key");

    expect(await response.text()).not.toContain("bad-key");
  });
});
