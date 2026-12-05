import { describe, expect, it } from "vitest";
import { Mailbox, MemoryShelf } from "./mailbox.ts";
import { handle } from "./relay.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const BASE = "https://relay.example";

function relay() {
  const mailbox = new Mailbox({ shelf: new MemoryShelf(), now: () => Date.parse("2026-12-05T10:00:00Z") });
  const call = (path: string, init: RequestInit = {}) =>
    handle(new Request(`${BASE}${path}`, init), { mailbox, writeKey: WRITE, readKey: READ });
  return { mailbox, call };
}

const note = (extra: Record<string, unknown> = {}) => ({
  eventId: "evt-1",
  agentId: "generalist",
  sessionId: "session_abc",
  project: "parks-and-recs",
  type: "prompt_received",
  occurredAt: "2026-12-05T03:00:00-07:00",
  source: "claude_code_hook",
  ...extra,
});

const post = (body: unknown, key = WRITE) => ({
  method: "POST",
  headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
  body: typeof body === "string" ? body : JSON.stringify(body),
});
const read = (key = READ) => ({ headers: { authorization: `Bearer ${key}` } });

describe("relay", () => {
  it("A cloud thread starts working: a note in, the same note out for the office, marked as cloud work", async () => {
    const { call } = relay();

    expect((await call("/notes", post(note()))).status).toBe(202);
    const out = await call("/notes?after=0", read());

    expect(out.status).toBe(200);
    expect(await out.json()).toEqual({ notes: [{ seq: 1, note: { ...note(), runsIn: "cloud" } }] });
  });

  it("checks every note with the same rules as the office: extra details are thrown away", async () => {
    const { call } = relay();
    await call("/notes", post(note({ prompt: "my secret plans", label: "Fixing login" })));

    const body = JSON.stringify(await (await call("/notes?after=0", read())).json());
    expect(body).not.toContain("secret plans");
    expect(body).toContain("Fixing login");
  });

  it("never carries the topic, which stays on your own computer", async () => {
    const { call } = relay();
    await call("/notes", post(note({ topic: "Fix the sofa" })));

    expect(JSON.stringify(await (await call("/notes?after=0", read())).json())).not.toContain("sofa");
  });

  it("refuses a note that breaks the rules, without repeating it", async () => {
    const { call } = relay();
    const response = await call("/notes", post(note({ agentId: "not ok!" })));

    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain("not ok!");
  });

  it.each([
    ["not JSON", "{"],
    ["too big", JSON.stringify(note({ label: "x".repeat(20_000) }))],
  ])("refuses a body that is %s", async (_why, body) => {
    const { call } = relay();
    expect((await call("/notes", post(body))).status).toBeGreaterThanOrEqual(400);
  });

  it("Wrong key: the write key cannot read and the read key cannot write, with no detail", async () => {
    const { call } = relay();

    const writeWithRead = await call("/notes", post(note(), READ));
    const readWithWrite = await call("/notes?after=0", read(WRITE));
    const noKey = await call("/notes?after=0");

    for (const response of [writeWithRead, readWithWrite, noKey]) {
      expect(response.status).toBe(401);
      expect(await response.text()).toBe("not allowed");
    }
  });

  it("says when notes come too fast", async () => {
    const { call } = relay();
    const statuses = [];
    for (let n = 0; n < 21; n += 1)
      statuses.push((await call("/notes", post(note({ eventId: `e${String(n)}` })))).status);

    expect(statuses.at(-1)).toBe(429);
  });

  it.each(["?after=-1", "?after=abc", "?after=1.5", ""])(
    "needs a whole-number cursor (%s)",
    async (query) => {
      const { call } = relay();
      expect((await call(`/notes${query}`, read())).status).toBe(400);
    },
  );

  it("answers a health check without a key, and nothing else anywhere", async () => {
    const { call } = relay();

    expect(await (await call("/health")).json()).toEqual({ status: "ok" });
    expect((await call("/")).status).toBe(404);
    expect((await call("/notes", { method: "DELETE", ...read() })).status).toBe(404);
  });
});
