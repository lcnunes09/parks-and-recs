import type { HireRecord } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { HIRES_PAGE_SIZE, HireSync, sendHireToRelay } from "./relay-hires.ts";

const record = (agentId: string, status: HireRecord["status"] = "hired"): HireRecord => ({
  agentId,
  status,
  name: "Wren",
  introduction: { agentId, runsOn: "cloud", signOff: [] },
  funBudget: false,
});

function sync(page: unknown, extra: { listening?: boolean; fails?: boolean } = {}) {
  const taken: HireRecord[][] = [];
  let cursor = 3;
  const asked: number[] = [];
  const hiresSync = new HireSync({
    fetchHires: (after) => {
      asked.push(after);
      return extra.fails === true ? Promise.reject(new Error("down")) : Promise.resolve(page as never);
    },
    take: (records) => taken.push([...records]),
    cursor: () => cursor,
    setCursor: (n) => {
      cursor = n;
    },
    listening: () => extra.listening === true,
  });
  return { hiresSync, taken, asked, cursor: () => cursor };
}

describe("HireSync paging", () => {
  it("keeps asking until the relay's pages run out, so the office holds every hire", async () => {
    const all = Array.from({ length: HIRES_PAGE_SIZE * 2 + 7 }, (_, i) => ({
      seq: i + 1,
      record: record(`h${String(i)}`),
    }));
    const taken: HireRecord[][] = [];
    const asked: number[] = [];
    let cursor = 0;
    const hiresSync = new HireSync({
      fetchHires: (after) => {
        asked.push(after);
        return Promise.resolve({ hires: all.filter((e) => e.seq > after).slice(0, HIRES_PAGE_SIZE) });
      },
      take: (records) => taken.push([...records]),
      cursor: () => cursor,
      setCursor: (n) => {
        cursor = n;
      },
    });

    await hiresSync.pollOnce();

    expect(asked).toEqual([0, HIRES_PAGE_SIZE, HIRES_PAGE_SIZE * 2]);
    expect(taken.flat()).toHaveLength(all.length);
    expect(cursor).toBe(all.length);
  });
});

describe("HireSync", () => {
  it("asks after the number it knows, hands the records over and moves the number on", async () => {
    const { hiresSync, taken, asked, cursor } = sync({
      hires: [
        { seq: 4, record: record("a") },
        { seq: 6, record: record("b") },
      ],
    });

    await hiresSync.pollOnce();

    expect(asked).toEqual([3]);
    expect(taken[0]?.map((r) => r.agentId)).toEqual(["a", "b"]);
    expect(cursor()).toBe(6);
  });

  it("skips a record that does not pass the same checks as an introduction", async () => {
    const { hiresSync, taken } = sync({
      hires: [
        { seq: 4, record: { ...record("a"), name: "<b>x</b>" } },
        { seq: 5, record: record("b") },
      ],
    });

    await hiresSync.pollOnce();

    expect(taken[0]?.map((r) => r.agentId)).toEqual(["b"]);
  });

  it("asks about once a minute, and rarely while the line to the relay is open", async () => {
    const quiet = await sync({ hires: [] }).hiresSync.pollOnce();
    const listening = await sync({ hires: [] }, { listening: true }).hiresSync.pollOnce();

    expect(quiet).toBe(60_000);
    expect(listening).toBe(5 * 60_000);
  });

  it("keeps what it had when the relay is down and tries again later", async () => {
    const { hiresSync, taken, cursor } = sync({}, { fails: true });

    const wait = await hiresSync.pollOnce();

    expect(taken).toEqual([]);
    expect(cursor()).toBe(3);
    expect(wait).toBeGreaterThan(0);
  });

  it("does not trust an answer that is not a list", async () => {
    const { hiresSync, taken } = sync({ hires: "nope" });

    await hiresSync.pollOnce();

    expect(taken).toEqual([]);
  });
});

describe("sendHireToRelay", () => {
  it("introduces first when the record is new to the relay, then answers, both with the computer's key", async () => {
    const calls: { method: string; path: string; auth: string | null }[] = [];
    const fakeFetch = (url: string | URL | Request, init?: RequestInit) => {
      calls.push({
        method: init?.method ?? "GET",
        path: new URL(url instanceof Request ? url.url : url.toString()).pathname,
        auth: new Headers(init?.headers).get("authorization"),
      });
      return Promise.resolve(new Response(null, { status: 202 }));
    };

    await sendHireToRelay(
      { url: "https://relay.test", readKey: "r" },
      "COMPUTER-KEY",
      fakeFetch,
    )(record("a"), true);

    expect(calls).toEqual([
      { method: "POST", path: "/hires", auth: "Bearer COMPUTER-KEY" },
      { method: "PUT", path: "/hires/a", auth: "Bearer COMPUTER-KEY" },
    ]);
  });

  it("only answers when the relay already knows the agent", async () => {
    const calls: string[] = [];
    const fakeFetch = (url: string | URL | Request, init?: RequestInit) => {
      calls.push(
        `${init?.method ?? "GET"} ${new URL(url instanceof Request ? url.url : url.toString()).pathname}`,
      );
      return Promise.resolve(new Response(null, { status: 200 }));
    };

    await sendHireToRelay({ url: "https://relay.test", readKey: "r" }, "k", fakeFetch)(record("a"), false);

    expect(calls).toEqual(["PUT /hires/a"]);
  });
});
