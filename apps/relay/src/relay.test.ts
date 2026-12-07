import { describe, expect, it } from "vitest";
import { Mailbox, MemoryShelf } from "./mailbox.ts";
import { handle } from "./relay.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const COMPUTER = "c".repeat(43);
const BASE = "https://relay.example";

function relay() {
  const mailbox = new Mailbox({ shelf: new MemoryShelf(), now: () => Date.parse("2026-12-05T10:00:00Z") });
  const call = (path: string, init: RequestInit = {}) =>
    handle(new Request(`${BASE}${path}`, init), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: COMPUTER,
    });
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

  it("carries a cloud session's token totals, numbers only (show-work-tokens: Cloud work counts too)", async () => {
    const { call } = relay();
    const usage = {
      part: "main",
      models: { "claude-sonnet-5-5": { input: 1, cacheWrite: 2, cacheRead: 3, output: 4 } },
    };
    await call("/notes", post(note({ type: "reply_ready", usage })));

    const body = (await (await call("/notes?after=0", read())).json()) as { notes: Array<{ note: object }> };
    expect(body.notes[0]?.note).toMatchObject({ usage });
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
    for (let n = 0; n < 41; n += 1)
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

describe("relay, shared between your computers (one-office)", () => {
  const fromHomePc = (extra: Record<string, unknown> = {}) =>
    note({ device: "Home-PC", installId: "inst_a", runsIn: "terminal", ...extra });
  const outNotes = async (call: ReturnType<typeof relay>["call"]) =>
    (
      (await (await call("/notes?after=0", read())).json()) as { notes: { note: Record<string, unknown> }[] }
    ).notes.map((n) => n.note);

  it("Work on the laptop shows on the desk PC: a computer's notes come out with its name, as computer work", async () => {
    const { call } = relay();

    expect((await call("/notes", post([fromHomePc()], COMPUTER))).status).toBe(202);

    expect(await outNotes(call)).toEqual([fromHomePc()]);
  });

  it("A cloud note pretends to be your laptop: it is kept as cloud work, without the computer's name", async () => {
    const { call } = relay();
    await call("/notes", post(fromHomePc()));

    const [stored] = await outNotes(call);
    expect(stored).toMatchObject({ runsIn: "cloud" });
    expect(stored).not.toHaveProperty("device");
    expect(stored).not.toHaveProperty("installId");
  });

  it("a computer's note cannot claim to be cloud work", async () => {
    const { call } = relay();
    await call("/notes", post([fromHomePc({ runsIn: "cloud" })], COMPUTER));

    expect((await outNotes(call))[0]).not.toHaveProperty("runsIn");
  });

  it("a computer's note cannot claim a cloud environment or start code", async () => {
    const { call } = relay();
    await call(
      "/notes",
      post([fromHomePc({ cloudEnv: "Default", startedFrom: "remote_projects" })], COMPUTER),
    );

    const [stored] = await outNotes(call);
    expect(stored).not.toHaveProperty("cloudEnv");
    expect(stored).not.toHaveProperty("startedFrom");
  });

  it("The topic stays home: a computer's note never carries it", async () => {
    const { call } = relay();
    await call("/notes", post([fromHomePc({ topic: "Fix the sofa" })], COMPUTER));

    expect(JSON.stringify(await outNotes(call))).not.toContain("sofa");
  });

  it("takes up to 20 notes in one request, in order", async () => {
    const { call } = relay();
    const batch = Array.from({ length: 20 }, (_, n) => fromHomePc({ eventId: `e${String(n)}` }));

    expect((await call("/notes", post(batch, COMPUTER))).status).toBe(202);
    expect((await outNotes(call)).map((n) => n.eventId)).toEqual(batch.map((n) => n.eventId));
  });

  it.each([
    ["more than 20 notes", Array.from({ length: 21 }, (_, n) => ({ eventId: `e${String(n)}` }))],
    ["no notes", []],
    ["a single note instead of a list", { eventId: "e1" }],
    ["a note without the computer's name", [{ device: undefined }]],
    ["a note without the install id", [{ installId: undefined }]],
    ["one bad note among good ones", [{}, { agentId: "not ok!" }]],
  ])("refuses a computer's request with %s, and keeps none of it", async (_why, extras) => {
    const { call, mailbox } = relay();
    const body = Array.isArray(extras) ? extras.map((extra) => fromHomePc(extra)) : fromHomePc(extras);

    expect((await call("/notes", post(body, COMPUTER))).status).toBe(400);
    expect(mailbox.size()).toBe(0);
  });

  it("the cloud key still sends one note at a time", async () => {
    const { call } = relay();
    expect((await call("/notes", post([note()]))).status).toBe(400);
  });

  it("the computer key cannot read, and a relay without one refuses computer notes", async () => {
    const { call } = relay();
    expect((await call("/notes?after=0", read(COMPUTER))).status).toBe(401);

    const mailbox = new Mailbox({ shelf: new MemoryShelf(), now: () => 0 });
    const noComputerKey = await handle(new Request(`${BASE}/notes`, post([fromHomePc()], "")), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: "",
    });
    expect(noComputerKey.status).toBe(401);
  });
});
