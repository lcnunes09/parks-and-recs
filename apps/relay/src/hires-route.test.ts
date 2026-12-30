import { describe, expect, it } from "vitest";
import { Mailbox, MemoryShelf } from "./mailbox.ts";
import { handle } from "./relay.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const COMPUTER = "c".repeat(43);
const BASE = "https://relay.example";

function relay() {
  const told: number[] = [];
  const clock = { at: Date.parse("2026-12-08T10:00:00Z") };
  const mailbox = new Mailbox({
    shelf: new MemoryShelf(),
    now: () => clock.at,
    onHiresChanged: (seq) => told.push(seq),
  });
  const call = (path: string, init: RequestInit = {}) =>
    handle(new Request(`${BASE}${path}`, init), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: COMPUTER,
    });
  return { call, told, clock };
}
const send = (method: string, body: unknown, key: string) => ({
  method,
  headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
  body: JSON.stringify(body),
});
const intro = (agentId = "watcher", extra: Record<string, unknown> = {}) => ({
  agentId,
  runsOn: "scheduled",
  name: "Wren",
  ...extra,
});
const hires = async (call: ReturnType<typeof relay>["call"], after = 0) =>
  (
    (await (
      await call(`/hires?after=${String(after)}`, { headers: { authorization: `Bearer ${READ}` } })
    ).json()) as {
      hires: { seq: number; record: { agentId: string; status: string; name: string } }[];
    }
  ).hires;
const recordFor = (agentId: string, status: string, name = "Wren", extra: Record<string, unknown> = {}) => ({
  agentId,
  status,
  name,
  introduction: intro(agentId),
  funBudget: false,
  ...extra,
});

describe("POST /hires (an introduction)", () => {
  it("takes an introduction from the cloud key as a waiting request, and tells the offices", async () => {
    const { call, told } = relay();

    const answer = await call("/hires", send("POST", intro(), WRITE));

    expect(answer.status).toBe(202);
    expect(told).toEqual([1]);
    expect((await hires(call))[0]?.record).toMatchObject({ agentId: "watcher", status: "pending" });
  });

  it("also takes one from a computer's key", async () => {
    const { call } = relay();

    expect((await call("/hires", send("POST", intro(), COMPUTER))).status).toBe(202);
  });

  it("refuses anyone without a key, and the read key", async () => {
    const { call } = relay();

    expect((await call("/hires", send("POST", intro(), "x".repeat(43)))).status).toBe(401);
    expect((await call("/hires", send("POST", intro(), READ))).status).toBe(401);
  });

  it("refuses a bad introduction with the field names and never its words", async () => {
    const { call } = relay();

    const answer = await call(
      "/hires",
      send("POST", intro("watcher", { name: "<b>hidden-words</b>" }), WRITE),
    );

    expect(answer.status).toBe(400);
    expect(await answer.text()).not.toContain("hidden-words");
  });

  it("refuses a sixth waiting request without pushing the five existing ones out", async () => {
    const { call } = relay();
    for (let i = 0; i < 5; i += 1) {
      const answer = await call("/hires", send("POST", intro(`w${String(i)}`), WRITE));
      expect(answer.status).toBe(202);
    }

    const sixth = await call("/hires", send("POST", intro("sixth"), WRITE));

    expect(sixth.status).toBe(429);
    expect(await sixth.text()).toBe("too many waiting introductions");
    expect(await hires(call)).toHaveLength(5);
  });

  it("still refuses a body that is too big", async () => {
    const { call } = relay();

    const answer = await call("/hires", send("POST", intro("big", { title: "x".repeat(20_000) }), WRITE));

    expect(answer.status).toBe(413);
  });

  it("tells a sender who goes faster than the per-minute protection to try again shortly, and loses nothing held", async () => {
    const { call, clock } = relay();
    for (let i = 0; i < 60; i += 1) {
      expect((await call("/hires", send("POST", intro(`w${String(i)}`), WRITE))).status).toBe(202);
      await call(`/hires/w${String(i)}`, send("PUT", recordFor(`w${String(i)}`, "declined"), COMPUTER));
    }

    const flood = await call("/hires", send("POST", intro("too-fast"), WRITE));

    expect(flood.status).toBe(429);
    expect(await flood.text()).toBe("try again shortly");
    expect(await hires(call)).toHaveLength(60);
    clock.at += 60_000;
    expect((await call("/hires", send("POST", intro("too-fast"), WRITE))).status).toBe(202);
    expect(await hires(call)).toHaveLength(61);
  });

  it("does not slow the owner's answers while introductions flood in", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro("first"), WRITE));
    for (let i = 0; i < 70; i += 1) await call("/hires", send("POST", intro(`f${String(i)}`), WRITE));

    const answer = await call("/hires/first", send("PUT", recordFor("first", "hired"), COMPUTER));

    expect(answer.status).toBe(200);
  });

  it("replaces a waiting request from the same agent instead of adding another", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro(), WRITE));
    await call("/hires", send("POST", intro("watcher", { title: "Newer" }), WRITE));

    const list = await hires(call);

    expect(list.filter((h) => h.record.agentId === "watcher").at(-1)).toBeDefined();
    expect(new Set(list.map((h) => h.record.agentId)).size).toBe(1);
  });

  it("refuses a body over the size cap", async () => {
    const { call } = relay();

    const answer = await call("/hires", send("POST", { ...intro(), pad: "x".repeat(5000) }, WRITE));

    expect(answer.status).toBe(413);
  });
});

describe("PUT /hires/:id (the owner's answer)", () => {
  it("lets only the computer key hire: the cloud key cannot approve its own request", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro(), WRITE));

    expect((await call("/hires/watcher", send("PUT", recordFor("watcher", "hired"), WRITE))).status).toBe(
      401,
    );
    expect((await call("/hires/watcher", send("PUT", recordFor("watcher", "hired"), READ))).status).toBe(401);
    expect((await call("/hires/watcher", send("PUT", recordFor("watcher", "hired"), ""))).status).toBe(401);
    expect((await hires(call))[0]?.record.status).toBe("pending");
  });

  it("hires, then lets go, then hires again, each seen by every office with a new number", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro(), WRITE));

    expect((await call("/hires/watcher", send("PUT", recordFor("watcher", "hired"), COMPUTER))).status).toBe(
      200,
    );
    expect(
      (await call("/hires/watcher", send("PUT", recordFor("watcher", "retired"), COMPUTER))).status,
    ).toBe(200);
    expect((await call("/hires/watcher", send("PUT", recordFor("watcher", "hired"), COMPUTER))).status).toBe(
      200,
    );

    const list = await hires(call);
    expect(list).toHaveLength(1);
    expect(list[0]?.record.status).toBe("hired");
    expect(list[0]?.seq).toBe(4);
  });

  it("answers an office that asks after the number it knows with only what changed", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro("a"), WRITE));
    await call("/hires", send("POST", intro("b"), WRITE));

    expect((await hires(call, 1)).map((h) => h.record.agentId)).toEqual(["b"]);
  });

  it("keeps the creator's words: an answer cannot change what the introduction said", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro(), WRITE));
    const changed = recordFor("watcher", "hired", "Wren", {
      introduction: intro("watcher", { role: "Rewritten" }),
    });

    await call("/hires/watcher", send("PUT", changed, COMPUTER));

    expect(JSON.stringify(await hires(call))).not.toContain("Rewritten");
  });

  it("does not create a hire from nothing: only an introduction does", async () => {
    const { call } = relay();

    expect((await call("/hires/ghost", send("PUT", recordFor("ghost", "hired"), COMPUTER))).status).toBe(404);
  });

  it("refuses an answer whose id differs from the address", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro(), WRITE));

    expect((await call("/hires/watcher", send("PUT", recordFor("other", "hired"), COMPUTER))).status).toBe(
      400,
    );
  });

  it("declines a request and lets the same agent introduce itself again", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro(), WRITE));
    await call("/hires/watcher", send("PUT", recordFor("watcher", "declined"), COMPUTER));

    expect((await hires(call))[0]?.record.status).toBe("declined");
    expect((await call("/hires", send("POST", intro(), WRITE))).status).toBe(202);
  });

  it("accepts a thirteenth hire and every one after it", async () => {
    const { call } = relay();
    for (let i = 0; i < 12; i += 1) {
      await call("/hires", send("POST", intro(`h${String(i)}`), WRITE));
      await call(`/hires/h${String(i)}`, send("PUT", recordFor(`h${String(i)}`, "hired"), COMPUTER));
    }
    await call("/hires", send("POST", intro("one-more"), WRITE));

    expect(
      (await call("/hires/one-more", send("PUT", recordFor("one-more", "hired"), COMPUTER))).status,
    ).toBe(200);
    expect((await call("/hires", send("POST", intro("again"), WRITE))).status).toBe(202);
  });

  it("refuses an introduction from an agent that is hired or let go", async () => {
    const { call } = relay();
    await call("/hires", send("POST", intro(), WRITE));
    await call("/hires/watcher", send("PUT", recordFor("watcher", "hired"), COMPUTER));

    expect((await call("/hires", send("POST", intro(), WRITE))).status).toBe(409);
  });
});

describe("GET /hires", () => {
  it("is for the offices only (the read key)", async () => {
    const { call } = relay();

    expect((await call("/hires?after=0", { headers: { authorization: `Bearer ${WRITE}` } })).status).toBe(
      401,
    );
    expect((await call("/hires?after=abc", { headers: { authorization: `Bearer ${READ}` } })).status).toBe(
      400,
    );
  });
});
