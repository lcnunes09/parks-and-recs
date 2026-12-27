import { describe, expect, it } from "vitest";
import { Mailbox, MemoryShelf } from "./mailbox.ts";
import { handle } from "./relay.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const COMPUTER = "c".repeat(43);
const BASE = "https://relay.example";
const START = Date.parse("2026-12-20T10:00:00Z");
const HOUR = 60 * 60 * 1_000;

function relay() {
  let now = START;
  let n = 0;
  const told: number[] = [];
  const mailbox = new Mailbox({
    shelf: new MemoryShelf(),
    now: () => now,
    newId: () => String((n += 1)).padStart(32, "0"),
    onReleaseRequestsChanged: (seq) => told.push(seq),
  });
  const call = (path: string, init: RequestInit = {}) =>
    handle(new Request(`${BASE}${path}`, init), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: COMPUTER,
    });
  return {
    call,
    told,
    later: (ms: number) => {
      now += ms;
    },
  };
}
type Relay = ReturnType<typeof relay>;

const send = (method: string, body: unknown, key: string) => ({
  method,
  headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
  body: JSON.stringify(body),
});
const get = (key: string) => ({ headers: { authorization: `Bearer ${key}` } });
const ask = (repo = "owner/project", extra: Record<string, unknown> = {}) => ({
  repo,
  sessionId: "abc-1",
  role: "release keeper",
  ...extra,
});
const ID = (n: number) => String(n).padStart(32, "0");

const listed = async (r: Relay, after = 0) =>
  (
    (await (await r.call(`/release-requests?after=${String(after)}`, get(READ))).json()) as {
      requests: { seq: number; id: string; status: string; request: { repo: string } }[];
    }
  ).requests;

describe("POST /release-requests (an agent asks)", () => {
  it("takes a request from the cloud key as a waiting one, tells the offices, and answers with an id only", async () => {
    const r = relay();

    const answer = await r.call("/release-requests", send("POST", ask(), WRITE));

    expect(answer.status).toBe(202);
    expect(await answer.json()).toEqual({ id: ID(1) });
    expect(r.told).toEqual([1]);
    expect((await listed(r))[0]).toMatchObject({ id: ID(1), status: "waiting" });
  });

  it("also takes one from a computer's key", async () => {
    const r = relay();
    expect((await r.call("/release-requests", send("POST", ask(), COMPUTER))).status).toBe(202);
  });

  it("refuses anyone without the key, and the read key", async () => {
    const r = relay();
    expect((await r.call("/release-requests", send("POST", ask(), "x".repeat(43)))).status).toBe(401);
    expect((await r.call("/release-requests", send("POST", ask(), READ))).status).toBe(401);
    expect((await r.call("/release-requests", { method: "POST", body: "{}" })).status).toBe(401);
    expect(await listed(r)).toEqual([]);
  });

  it("refuses an invalid request with field names and never its words", async () => {
    const r = relay();
    const answer = await r.call(
      "/release-requests",
      send("POST", ask("owner/project", { version: "banana", extra: "SECRET-WORDS" }), WRITE),
    );

    expect(answer.status).toBe(400);
    expect(await answer.text()).not.toContain("SECRET-WORDS");
    expect(await listed(r)).toEqual([]);
  });

  it("refuses a body that is not JSON, and one that is too big", async () => {
    const r = relay();
    const bad = await r.call("/release-requests", {
      method: "POST",
      headers: { authorization: `Bearer ${WRITE}` },
      body: "nope",
    });
    expect(bad.status).toBe(400);
    const big = await r.call("/release-requests", send("POST", { pad: "x".repeat(5000) }, WRITE));
    expect(big.status).toBe(413);
  });

  it("keeps only the newer request for the same project", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask("owner/project", { version: "v1.0.0" }), WRITE));
    await r.call("/release-requests", send("POST", ask("owner/project", { version: "v1.0.1" }), WRITE));

    const rows = await listed(r);
    const byId = Object.fromEntries(rows.map((row) => [row.id, row.status]));
    expect(byId).toEqual({ [ID(1)]: "replaced", [ID(2)]: "waiting" });
  });

  it("holds five waiting at most, and says so plainly", async () => {
    const r = relay();
    for (let i = 1; i <= 5; i += 1)
      expect(
        (await r.call("/release-requests", send("POST", ask(`owner/p${String(i)}`), WRITE))).status,
      ).toBe(202);

    const sixth = await r.call("/release-requests", send("POST", ask("owner/p6"), WRITE));

    expect(sixth.status).toBe(429);
    expect(await sixth.text()).toBe("five requests are waiting already");
  });

  it("lets a project already waiting replace its request even when five are waiting", async () => {
    const r = relay();
    for (let i = 1; i <= 5; i += 1)
      await r.call("/release-requests", send("POST", ask(`owner/p${String(i)}`), WRITE));
    expect((await r.call("/release-requests", send("POST", ask("owner/p3"), WRITE))).status).toBe(202);
  });

  it("frees places when waiting requests expire after a day", async () => {
    const r = relay();
    for (let i = 1; i <= 5; i += 1)
      await r.call("/release-requests", send("POST", ask(`owner/p${String(i)}`), WRITE));
    r.later(25 * HOUR);
    expect((await r.call("/release-requests", send("POST", ask("owner/p6"), WRITE))).status).toBe(202);
  });
});

describe("GET /release-requests?after=N (the office reads)", () => {
  it("needs the read key and a whole number", async () => {
    const r = relay();
    expect((await r.call("/release-requests?after=0", get(WRITE))).status).toBe(401);
    expect((await r.call("/release-requests?after=0")).status).toBe(401);
    expect((await r.call("/release-requests?after=abc", get(READ))).status).toBe(400);
  });

  it("lists only what changed after the number", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask("owner/a"), WRITE));
    await r.call("/release-requests", send("POST", ask("owner/b"), WRITE));

    expect((await listed(r, 1)).map((row) => row.request.repo)).toEqual(["owner/b"]);
  });

  it("shows a waiting request older than a day as expired", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask(), WRITE));
    r.later(25 * HOUR);
    expect((await listed(r))[0]?.status).toBe("expired");
  });
});

describe("PUT /release-requests/<id> (the office answers)", () => {
  it("needs the computer key: the cloud key and the read key cannot answer", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask(), WRITE));

    const body = { status: "card-open" };
    expect((await r.call(`/release-requests/${ID(1)}`, send("PUT", body, WRITE))).status).toBe(401);
    expect((await r.call(`/release-requests/${ID(1)}`, send("PUT", body, READ))).status).toBe(401);
    expect((await r.call(`/release-requests/${ID(1)}`, send("PUT", body, COMPUTER))).status).toBe(200);
    expect((await listed(r))[0]?.status).toBe("card-open");
  });

  it("tells the offices about the change", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask(), WRITE));
    await r.call(`/release-requests/${ID(1)}`, send("PUT", { status: "held" }, COMPUTER));
    expect(r.told).toEqual([1, 2]);
  });

  it("takes only the closed list of words, a short reason and a public release link", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask(), WRITE));
    const put = (body: unknown) => r.call(`/release-requests/${ID(1)}`, send("PUT", body, COMPUTER));

    expect((await put({ status: "approved" })).status).toBe(400);
    expect((await put({ status: "waiting" })).status).toBe(400);
    expect((await put({ status: "stopped", reason: "line\nbreak" })).status).toBe(400);
    expect((await put({ status: "released", link: "http://evil.example/x" })).status).toBe(400);
    expect(
      (await put({ status: "released", link: "https://github.com/owner/project/releases/tag/v1.0.0" }))
        .status,
    ).toBe(200);
  });

  it("takes the words for a card that was replaced, superseded or expired, with only a plain reason and link", async () => {
    const r = relay();
    for (const repo of ["owner/a", "owner/b", "owner/c", "owner/d"])
      await r.call("/release-requests", send("POST", ask(repo), WRITE));
    const put = (n: number, body: unknown) =>
      r.call(`/release-requests/${ID(n)}`, send("PUT", body, COMPUTER));
    expect((await put(1, { status: "replaced", reason: "a newer request took its place" })).status).toBe(200);
    expect(
      (
        await put(2, {
          status: "superseded",
          link: "https://github.com/owner/project/releases/tag/v1.0.0",
        })
      ).status,
    ).toBe(200);
    expect((await put(3, { status: "expired", reason: "stopped with no action for 3 days" })).status).toBe(
      200,
    );
    expect((await put(4, { status: "superseded", link: "http://evil.example/x" })).status).toBe(400);
  });

  it("lets a refused request be answered again as accepted once its project finished connecting", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask("owner/a"), WRITE));
    const put = (body: unknown) => r.call(`/release-requests/${ID(1)}`, send("PUT", body, COMPUTER));
    expect((await put({ status: "refused", reason: "the owner needs to install Rosa's App" })).status).toBe(
      200,
    );
    expect((await put({ status: "accepted" })).status).toBe(200);
  });

  it("is a 404 for an unknown request, and a 409 once it expired or was replaced", async () => {
    const r = relay();
    expect(
      (await r.call(`/release-requests/${ID(9)}`, send("PUT", { status: "held" }, COMPUTER))).status,
    ).toBe(404);
    await r.call("/release-requests", send("POST", ask("owner/a"), WRITE));
    await r.call("/release-requests", send("POST", ask("owner/a"), WRITE));
    expect(
      (await r.call(`/release-requests/${ID(1)}`, send("PUT", { status: "held" }, COMPUTER))).status,
    ).toBe(409);
    r.later(25 * HOUR);
    expect(
      (await r.call(`/release-requests/${ID(2)}`, send("PUT", { status: "held" }, COMPUTER))).status,
    ).toBe(409);
  });
});

describe("GET /release-requests/<id> (the asker reads its own status)", () => {
  it("answers with the status, reason and link only, to the cloud key or the read key", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask("owner/project", { line: "SAID-BY-ASKER" }), WRITE));
    await r.call(
      `/release-requests/${ID(1)}`,
      send("PUT", { status: "stopped", reason: "main is not green" }, COMPUTER),
    );

    for (const key of [WRITE, READ]) {
      const answer = await r.call(`/release-requests/${ID(1)}`, get(key));
      expect(answer.status).toBe(200);
      const text = await answer.text();
      expect(JSON.parse(text)).toEqual({ status: "stopped", reason: "main is not green" });
      expect(text).not.toContain("SAID-BY-ASKER");
    }
  });

  it("refuses everyone else, and answers 404 for an id nobody asked", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask(), WRITE));
    expect((await r.call(`/release-requests/${ID(1)}`, get("x".repeat(43)))).status).toBe(401);
    expect((await r.call(`/release-requests/${ID(1)}`)).status).toBe(401);
    expect((await r.call(`/release-requests/${ID(7)}`, get(WRITE))).status).toBe(404);
  });

  it("reads expired once a waiting request is a day old", async () => {
    const r = relay();
    await r.call("/release-requests", send("POST", ask(), WRITE));
    r.later(25 * HOUR);
    expect(await (await r.call(`/release-requests/${ID(1)}`, get(WRITE))).json()).toEqual({
      status: "expired",
    });
  });
});
