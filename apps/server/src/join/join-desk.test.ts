import { describe, expect, it } from "vitest";
import { JoinDesk, type JoinDeskDeps } from "./join-desk.ts";
import { makeJoinKeyPair, openKeys } from "./seal.ts";

const KEYS = { readKey: "r".repeat(43), computerKey: "c".repeat(43) };
const HOUR = 3_600_000;
const id = (n: number) => String(n).padStart(32, "0");

function desk(options: { approval?: boolean; keys?: typeof KEYS | undefined; failAnswer?: boolean } = {}) {
  let now = Date.parse("2026-12-08T10:00:00Z");
  let approval = options.approval ?? true;
  const asks: { id: string; body: Record<string, unknown> }[] = [];
  const published: string[] = [];
  const page = { joins: [] as { seq: number; join: Record<string, unknown> }[] };
  const deps: JoinDeskDeps = {
    now: () => now,
    keys: () => ("keys" in options ? options.keys : KEYS),
    fetchJoins: () => Promise.resolve(page),
    answer: (requestId, body) => {
      if (options.failAnswer === true) return Promise.reject(new Error("relay down"));
      asks.push({ id: requestId, body });
      return Promise.resolve();
    },
    approval: { isOn: () => approval, set: (on) => (approval = on) },
    changed: () => published.push("changed"),
  };
  const joinDesk = new JoinDesk(deps);
  const knock = (n: number, name = "Work-PC", extra: Record<string, unknown> = {}) => {
    const asker = makeJoinKeyPair();
    page.joins.push({
      seq: n,
      join: { id: id(n), name, publicKey: asker.publicKey, status: "waiting", at: now, ...extra },
    });
    return asker;
  };
  return { joinDesk, knock, asks, published, later: (ms: number) => (now += ms), isApproval: () => approval };
}

describe("the owner's join desk", () => {
  it("shows a computer that asked to join, and answers nothing until the owner does (approval on)", async () => {
    const { joinDesk, knock, asks } = desk();
    knock(1);

    await joinDesk.pollOnce();

    expect(joinDesk.view().waiting.map((r) => r.name)).toEqual(["Work-PC"]);
    expect(asks).toEqual([]);
  });

  it("approves: seals the working keys for that computer only, and the request leaves the waiting list", async () => {
    const { joinDesk, knock, asks } = desk();
    const asker = knock(1);
    await joinDesk.pollOnce();

    expect(await joinDesk.approve(id(1))).toBe("ok");

    expect(asks).toHaveLength(1);
    expect(asks[0]?.body.status).toBe("approved");
    expect(openKeys(String(asks[0]?.body.sealed), asker.privateKey)).toEqual(KEYS);
    expect(openKeys(String(asks[0]?.body.sealed), makeJoinKeyPair().privateKey)).toBeUndefined();
    expect(joinDesk.view().waiting).toEqual([]);
  });

  it("refuses: tells the relay no, with no keys", async () => {
    const { joinDesk, knock, asks } = desk();
    knock(1);
    await joinDesk.pollOnce();

    expect(await joinDesk.refuse(id(1))).toBe("ok");

    expect(asks[0]?.body).toEqual({ status: "refused" });
    expect(joinDesk.view().waiting).toEqual([]);
  });

  it("says plainly when it cannot tell the relay, and keeps the request waiting so the owner can try again", async () => {
    const { joinDesk, knock } = desk({ failAnswer: true });
    knock(1);
    await joinDesk.pollOnce();

    expect(await joinDesk.approve(id(1))).toBe("relay-failed");
    expect(joinDesk.view().waiting).toHaveLength(1);
  });

  it("never approves without the working keys (fails closed)", async () => {
    const { joinDesk, knock, asks } = desk({ keys: undefined });
    knock(1);
    await joinDesk.pollOnce();

    expect(await joinDesk.approve(id(1))).toBe("no-keys");
    expect(asks).toEqual([]);
  });

  it("does not answer a request that is not waiting, or that it never saw", async () => {
    const { joinDesk, knock } = desk();
    knock(1);
    await joinDesk.pollOnce();
    await joinDesk.refuse(id(1));

    expect(await joinDesk.approve(id(1))).toBe("not-found");
    expect(await joinDesk.approve(id(9))).toBe("not-found");
  });

  it("with approval off, lets a valid request in at once and says so quietly, not as something that needs you", async () => {
    const { joinDesk, knock, asks } = desk({ approval: false });
    knock(1, "Laptop");

    await joinDesk.pollOnce();

    expect(asks.map((a) => a.body.status)).toEqual(["approved"]);
    expect(joinDesk.view().waiting).toEqual([]);
    expect(joinDesk.view().joined.map((j) => j.name)).toEqual(["Laptop"]);
  });

  it("lets a request lapse after a day: it leaves the waiting list", async () => {
    const { joinDesk, knock, later } = desk();
    knock(1);
    await joinDesk.pollOnce();

    later(24 * HOUR + 1_000);

    expect(joinDesk.view().waiting).toEqual([]);
    expect(await joinDesk.approve(id(1))).toBe("not-found");
  });

  it("drops requests the relay says are expired or already answered", async () => {
    const { joinDesk, knock } = desk();
    knock(1, "Work-PC", { status: "expired" });
    knock(2, "Laptop", { status: "approved" });

    await joinDesk.pollOnce();

    expect(joinDesk.view().waiting).toEqual([]);
  });

  it("does not trust the relay: skips a request with a bad name, id or key", async () => {
    const { joinDesk, knock } = desk();
    knock(1, "Work-PC; rm -rf");
    knock(2, "Laptop", { publicKey: "short" });
    knock(3, "Desk", { id: "nope" });
    knock(4, "Good-PC");

    await joinDesk.pollOnce();

    expect(joinDesk.view().waiting.map((r) => r.name)).toEqual(["Good-PC"]);
  });

  it("tells windows to read again whenever the list changes", async () => {
    const { joinDesk, knock, published } = desk();
    knock(1);

    await joinDesk.pollOnce();
    await joinDesk.approve(id(1));

    expect(published.length).toBe(2);
  });

  it("remembers the approval switch, and starts with approval on", () => {
    const { joinDesk, isApproval } = desk();
    expect(joinDesk.view().approval).toBe(true);

    joinDesk.setApproval(false);

    expect(isApproval()).toBe(false);
    expect(joinDesk.view().approval).toBe(false);
  });

  it("never puts a key, code or sealed text in what windows read", async () => {
    const { joinDesk, knock } = desk();
    knock(1);
    await joinDesk.pollOnce();
    await joinDesk.approve(id(1));

    const everything = JSON.stringify(joinDesk.view());

    expect(everything).not.toContain(KEYS.readKey);
    expect(everything).not.toContain(KEYS.computerKey);
    expect(everything).not.toMatch(/publicKey|sealed/);
  });
});
