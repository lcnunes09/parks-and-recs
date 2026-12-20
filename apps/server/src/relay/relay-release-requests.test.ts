import { describe, expect, it } from "vitest";
import {
  answerReleaseRequestOnRelay,
  fetchReleaseRequestsFromRelay,
  ReleaseRequestSync,
  RELEASE_REQUESTS_LISTENING_MS,
  RELEASE_REQUESTS_POLL_MS,
} from "./relay-release-requests.ts";

const row = (seq: number, id = `id${String(seq)}`) => ({
  seq,
  id,
  status: "waiting",
  at: 100,
  request: { repo: "o/r" },
});

function sync(page: unknown, extra: { listening?: boolean; fails?: boolean } = {}) {
  const taken: { id: string }[][] = [];
  let cursor = 3;
  const asked: number[] = [];
  const releaseSync = new ReleaseRequestSync({
    fetchRequests: (after) => {
      asked.push(after);
      return extra.fails === true ? Promise.reject(new Error("down")) : Promise.resolve(page);
    },
    take: (rows) => {
      taken.push(rows.map((r) => ({ id: r.id })));
      return Promise.resolve();
    },
    cursor: () => cursor,
    setCursor: (n) => {
      cursor = n;
    },
    listening: () => extra.listening === true,
  });
  return { releaseSync, taken, asked, cursor: () => cursor };
}

describe("ReleaseRequestSync", () => {
  it("asks after the number it knows, hands the requests over and moves the number on", async () => {
    const { releaseSync, taken, asked, cursor } = sync({ requests: [row(4), row(6)] });

    expect(await releaseSync.pollOnce()).toBe(RELEASE_REQUESTS_POLL_MS);

    expect(asked).toEqual([3]);
    expect(taken[0]?.map((r) => r.id)).toEqual(["id4", "id6"]);
    expect(cursor()).toBe(6);
  });

  it("waits longer between asks while the line to the relay is open", async () => {
    const { releaseSync } = sync({ requests: [] }, { listening: true });
    expect(await releaseSync.pollOnce()).toBe(RELEASE_REQUESTS_LISTENING_MS);
  });

  it("keeps its number when nothing is new", async () => {
    const { releaseSync, taken, cursor } = sync({ requests: [] });
    await releaseSync.pollOnce();
    expect(taken).toEqual([]);
    expect(cursor()).toBe(3);
  });

  it("drops rows that are not a numbered request, and ignores a page that is not a page", async () => {
    const odd = sync({ requests: [{ seq: "x" }, row(5)] });
    await odd.releaseSync.pollOnce();
    expect(odd.taken[0]?.map((r) => r.id)).toEqual(["id5"]);

    const junk = sync({ nope: true });
    expect(await junk.releaseSync.pollOnce()).toBeGreaterThan(0);
    expect(junk.taken).toEqual([]);
  });

  it("backs off when the relay cannot be reached, and moves the number only after the requests were handled", async () => {
    const down = sync({}, { fails: true });
    expect(await down.releaseSync.pollOnce()).toBeGreaterThan(0);
    expect(down.cursor()).toBe(3);

    let cursor = 0;
    const failing = new ReleaseRequestSync({
      fetchRequests: () => Promise.resolve({ requests: [row(1)] }),
      take: () => Promise.reject(new Error("could not open")),
      cursor: () => cursor,
      setCursor: (n) => {
        cursor = n;
      },
    });
    await failing.pollOnce();
    expect(cursor).toBe(0);
  });
});

describe("talking to the relay", () => {
  it("reads with the read key and sends the answer with the computer's key, one word and the public facts", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const doFetch = (url: string, init?: RequestInit) => {
      calls.push({ url, init: init ?? {} });
      return Promise.resolve(new Response(JSON.stringify({ requests: [] }), { status: 200 }));
    };
    const settings = { url: "https://relay.example", readKey: "r".repeat(43) };

    await fetchReleaseRequestsFromRelay(settings, 5_000, doFetch)(7);
    await answerReleaseRequestOnRelay(settings, "c".repeat(43), doFetch)("a".repeat(32), "released", {
      link: "https://github.com/o/r/releases/tag/v1.0.0",
    });

    expect(calls[0]?.url).toBe("https://relay.example/release-requests?after=7");
    expect((calls[0]?.init.headers as Record<string, string>).authorization).toBe(`Bearer ${"r".repeat(43)}`);
    expect(calls[1]?.url).toBe(`https://relay.example/release-requests/${"a".repeat(32)}`);
    expect(calls[1]?.init.method).toBe("PUT");
    expect((calls[1]?.init.headers as Record<string, string>).authorization).toBe(`Bearer ${"c".repeat(43)}`);
    expect(JSON.parse(calls[1]?.init.body as string)).toEqual({
      status: "released",
      link: "https://github.com/o/r/releases/tag/v1.0.0",
    });
  });

  it("rejects when the relay refuses, so the caller can say so", async () => {
    const doFetch = () =>
      Promise.resolve(new Response("no", { status: 503, headers: { "retry-after": "900" } }));
    const settings = { url: "https://relay.example", readKey: "r".repeat(43) };
    await expect(fetchReleaseRequestsFromRelay(settings, 5_000, doFetch)(0)).rejects.toBeDefined();
    await expect(
      answerReleaseRequestOnRelay(settings, "c".repeat(43), doFetch)("a".repeat(32), "held", {}),
    ).rejects.toBeDefined();
  });
});
