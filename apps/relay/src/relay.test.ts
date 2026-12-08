import { describe, expect, it } from "vitest";
import { Mailbox, MemoryShelf } from "./mailbox.ts";
import { handle } from "./relay.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const COMPUTER = "c".repeat(43);
const BASE = "https://relay.example";

function relay(listen?: (request: Request) => Response) {
  const mailbox = new Mailbox({
    shelf: new MemoryShelf(),
    now: () => Date.parse("2026-12-05T10:00:00Z"),
    newSeed: () => "seed-1",
  });
  const call = (path: string, init: RequestInit = {}) =>
    handle(new Request(`${BASE}${path}`, init), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: COMPUTER,
      ...(listen ? { listen } : {}),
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

  it("carries the kind of work a session's branch names, from a computer and from the cloud (one-teammate-per-thread)", async () => {
    const { call } = relay();

    expect((await call("/notes", post([fromHomePc({ workKind: "fix" })], COMPUTER))).status).toBe(202);
    expect((await call("/notes", post(note({ workKind: "spec" })))).status).toBe(202);

    expect((await outNotes(call)).map((n) => n.workKind)).toEqual(["fix", "spec"]);
  });

  it("carries the feature a session's branch names, and drops one that is not a plain topic (work-pipeline)", async () => {
    const { call } = relay();

    expect((await call("/notes", post([fromHomePc({ feature: "show-questions" })], COMPUTER))).status).toBe(
      202,
    );
    expect((await call("/notes", post(note({ feature: "Not A Topic/../x" })))).status).toBe(202);

    expect((await outNotes(call)).map((n) => n.feature)).toEqual(["show-questions", undefined]);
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

  it("a computer's note cannot claim a cloud thread", async () => {
    const { call } = relay();
    await call("/notes", post([fromHomePc({ threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12" })], COMPUTER));

    expect((await outNotes(call))[0]).not.toHaveProperty("threadId");
  });

  it("a cloud note keeps its thread id", async () => {
    const { call } = relay();
    await call("/notes", post(note({ threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12" })));

    expect((await outNotes(call))[0]).toMatchObject({ threadId: "cse_01ABCDEFGHJKMNPQRSTVWXYZ12" });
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

describe("relay, one day of office life on every computer (continuous-office)", () => {
  const AT = Date.parse("2026-12-05T10:00:00Z");
  const walk = { kind: "walk", at: AT, id: "walk:Home-PC:1", place: "cafe" };
  const lines = {
    kind: "lines",
    at: AT,
    id: "lines:cafe:1",
    spot: "cafe",
    lines: [
      { speaker: "iris", text: "Coffee first?" },
      { speaker: "sam", text: "Always." },
    ],
  };
  const invite = { kind: "invite", at: AT, id: "invite:1", speaker: "leo", text: "Ping-pong?" };
  const outNotes = async (call: ReturnType<typeof relay>["call"]) =>
    ((await (await call("/notes?after=0", read())).json()) as { notes: { note: unknown }[] }).notes.map(
      (n) => n.note,
    );

  it("Two computers: every office reads the same seed for the day with the read key, made once", async () => {
    const { call } = relay();
    const first = await call("/seed", read());

    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ seed: "seed-1" });
    expect(await (await call("/seed", read())).json()).toEqual({ seed: "seed-1" });
  });

  it("the seed is only for your offices: no other key reads it, and nothing can set it", async () => {
    const { call } = relay();
    expect((await call("/seed", read(WRITE))).status).toBe(401);
    expect((await call("/seed", read(COMPUTER))).status).toBe(401);
    expect((await call("/seed", read(""))).status).toBe(401);
    expect((await call("/seed", post({ seed: "mine" }, READ))).status).toBe(404);
  });

  it("You walk, and fun-token lines: a computer shares them with its work notes, checked and in order", async () => {
    const { call } = relay();
    const work = note({ device: "Home-PC", installId: "inst_a" });

    expect((await call("/notes", post([walk, work, lines, invite], COMPUTER))).status).toBe(202);
    expect(await outNotes(call)).toEqual([walk, work, lines, invite]);
  });

  it("keeps only what a life note may say", async () => {
    const { call } = relay();
    await call("/notes", post([{ ...walk, topic: "Fix the sofa", device: "Home-PC" }], COMPUTER));

    expect(await outNotes(call)).toEqual([walk]);
  });

  it.each([
    [
      "a line that looks like a secret",
      { ...invite, text: "sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789" },
    ],
    ["a line that is too long", { ...invite, text: "x".repeat(81) }],
    ["a walk off the grounds", { ...walk, place: undefined, to: { x: 1_000, z: 0 } }],
    [
      "a kind of life note that is not shared",
      { kind: "status", at: AT, id: "s", agentId: "leo", state: "idle" },
    ],
  ])("refuses a computer's batch with %s, and keeps none of it", async (_why, bad) => {
    const { call, mailbox } = relay();

    expect((await call("/notes", post([walk, bad], COMPUTER))).status).toBe(400);
    expect(mailbox.size()).toBe(0);
  });

  it("the cloud cannot move you or put words in anyone's mouth", async () => {
    const { call, mailbox } = relay();

    expect((await call("/notes", post(walk))).status).toBe(400);
    expect((await call("/notes", post(lines))).status).toBe(400);
    expect(mailbox.size()).toBe(0);
  });
});

describe("GET /listen (cloud-status-in-real-time)", () => {
  const upgrade = (key: string | undefined) => ({
    headers: { upgrade: "websocket", ...(key === undefined ? {} : { authorization: `Bearer ${key}` }) },
  });

  it("opens the line for a request that carries the read key and asks to upgrade", async () => {
    const listened: string[] = [];
    const { call } = relay((request) => {
      listened.push(new URL(request.url).pathname);
      return new Response("line", { status: 200 });
    });
    const response = await call("/listen", upgrade(READ));
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("line");
    expect(listened).toEqual(["/listen"]);
  });

  it("turns away the write key, the computer key and no key, without opening anything", async () => {
    let opened = 0;
    const { call } = relay(() => {
      opened += 1;
      return new Response("line");
    });
    for (const key of [WRITE, COMPUTER, "x".repeat(43), undefined]) {
      expect((await call("/listen", upgrade(key))).status).toBe(401);
    }
    expect(opened).toBe(0);
  });

  it("does not take the key from the address, which ends up in logs", async () => {
    const { call } = relay(() => new Response("line"));
    const response = await call(`/listen?key=${READ}`, { headers: { upgrade: "websocket" } });
    expect(response.status).toBe(401);
  });

  it("asks for an upgrade when a plain request arrives", async () => {
    const { call } = relay(() => new Response("line"));
    expect((await call("/listen", { headers: { authorization: `Bearer ${READ}` } })).status).toBe(426);
  });

  it("is simply not there when the relay has no line to offer", async () => {
    const { call } = relay();
    expect((await call("/listen", upgrade(READ))).status).toBe(404);
  });

  it("only listens to GET", async () => {
    const { call } = relay(() => new Response("line"));
    expect((await call("/listen", { method: "POST", ...upgrade(READ) })).status).toBe(404);
  });
});

describe("relay, the cloud reporter file (one-teammate-per-thread)", () => {
  const FILE = "// the single-file reporter\n";
  const sha = async (text: string) =>
    [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  const put = (body: string, key = COMPUTER) => ({
    method: "PUT",
    headers: { authorization: `Bearer ${key}` },
    body,
  });
  const get = (key = WRITE) => ({ headers: { authorization: `Bearer ${key}` } });

  it("keeps a file under its checksum, and serves it to a cloud environment", async () => {
    const { call } = relay();
    const hash = await sha(FILE);

    expect((await call(`/reporter/${hash}`, put(FILE))).status).toBe(201);

    const answer = await call(`/reporter/${hash}`, get());
    expect([answer.status, await answer.text()]).toEqual([200, FILE]);
    expect((await call(`/reporter/${hash}`, get(READ))).status).toBe(200);
  });

  it("refuses a file that does not have the checksum it is put under", async () => {
    const { call } = relay();
    expect((await call(`/reporter/${await sha("other")}`, put(FILE))).status).toBe(400);
  });

  it("lets only your computers put a file", async () => {
    const { call } = relay();
    const hash = await sha(FILE);
    expect((await call(`/reporter/${hash}`, put(FILE, WRITE))).status).toBe(401);
    expect((await call(`/reporter/${hash}`, put(FILE, "x".repeat(43)))).status).toBe(401);
    expect((await call(`/reporter/${hash}`, { method: "PUT", body: FILE })).status).toBe(401);
  });

  it("serves a file to anyone who names its checksum, because a cloud setup script runs before the environment's key is added to requests", async () => {
    const { call } = relay();
    const hash = await sha(FILE);
    await call(`/reporter/${hash}`, put(FILE));

    const answer = await call(`/reporter/${hash}`, { method: "GET" });

    expect([answer.status, await answer.text()]).toEqual([200, FILE]);
    expect((await call(`/reporter/${hash}`, get("x".repeat(43)))).status).toBe(200);
  });

  it("still keeps notes behind their keys", async () => {
    const { call } = relay();
    expect((await call("/notes?after=0", { method: "GET" })).status).toBe(401);
    expect((await call("/notes", { method: "POST", body: "{}" })).status).toBe(401);
  });

  it("says not found for a checksum it does not have, and for anything that is not a checksum", async () => {
    const { call } = relay();
    expect((await call(`/reporter/${"0".repeat(64)}`, get())).status).toBe(404);
    expect((await call("/reporter/latest", get())).status).toBe(404);
  });

  it("keeps only the newest few", async () => {
    const { call } = relay();
    const files = ["a", "b", "c", "d"].map((letter) => `// ${letter}\n`);
    for (const file of files) await call(`/reporter/${await sha(file)}`, put(file));
    expect((await call(`/reporter/${await sha(files[0] as string)}`, get())).status).toBe(404);
    expect((await call(`/reporter/${await sha(files[3] as string)}`, get())).status).toBe(200);
  });

  it("refuses a file that is too big", async () => {
    const { call } = relay();
    const big = "x".repeat(1_500_001);
    expect((await call(`/reporter/${await sha(big)}`, put(big))).status).toBe(413);
  });
});

describe("relay, the signed note of the current reporter (automatic-updates)", () => {
  const FILE = "// the single-file reporter\n";
  const sha = async (text: string) =>
    [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  const putFile = (body: string) => ({
    method: "PUT",
    headers: { authorization: `Bearer ${COMPUTER}` },
    body,
  });
  const signedNote = (n: number, hash: string) => ({
    manifest: JSON.stringify({ v: 1, n, sha256: hash }),
    signature: "c2lnbmF0dXJl",
  });
  const putNote = (body: unknown, key = COMPUTER) => ({
    method: "PUT",
    headers: { authorization: `Bearer ${key}` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

  async function withFile() {
    const r = relay();
    const hash = await sha(FILE);
    await r.call(`/reporter/${hash}`, putFile(FILE));
    return { ...r, hash };
  }

  it("keeps the note and serves it with no key, because setup runs before any key arrives", async () => {
    const { call, hash } = await withFile();
    const note = signedNote(1, hash);

    expect((await call("/reporter/current", putNote(note))).status).toBe(201);
    const answer = await call("/reporter/current");
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual(note);
  });

  it("says 404 until a first note is kept", async () => {
    expect((await relay().call("/reporter/current")).status).toBe(404);
  });

  it("only your computer may put a note in", async () => {
    const { call, hash } = await withFile();
    const note = signedNote(1, hash);
    expect((await call("/reporter/current", putNote(note, WRITE))).status).toBe(401);
    expect((await call("/reporter/current", putNote(note, READ))).status).toBe(401);
    expect((await call("/reporter/current", { method: "PUT", body: JSON.stringify(note) })).status).toBe(401);
    expect((await call("/reporter/current")).status).toBe(404);
  });

  it("refuses a note that names a file the relay does not hold", async () => {
    const { call } = await withFile();
    expect((await call("/reporter/current", putNote(signedNote(1, "f".repeat(64))))).status).toBe(400);
  });

  it("refuses a number that does not go up, so an older note cannot replace a newer one", async () => {
    const { call, hash } = await withFile();
    await call("/reporter/current", putNote(signedNote(5, hash)));
    expect((await call("/reporter/current", putNote(signedNote(5, hash)))).status).toBe(409);
    expect((await call("/reporter/current", putNote(signedNote(4, hash)))).status).toBe(409);
    expect((await call("/reporter/current", putNote(signedNote(6, hash)))).status).toBe(201);
  });

  it.each([
    ["not JSON", "hello"],
    ["no signature", { manifest: JSON.stringify({ v: 1, n: 1, sha256: "a".repeat(64) }) }],
    ["a manifest that is not JSON", { manifest: "x", signature: "c2ln" }],
    [
      "an unknown version",
      { manifest: JSON.stringify({ v: 2, n: 1, sha256: "a".repeat(64) }), signature: "c2ln" },
    ],
    [
      "a negative number",
      { manifest: JSON.stringify({ v: 1, n: -1, sha256: "a".repeat(64) }), signature: "c2ln" },
    ],
    [
      "a signature that is not base64",
      { manifest: JSON.stringify({ v: 1, n: 1, sha256: "a".repeat(64) }), signature: "!!!" },
    ],
  ])("refuses a note with %s", async (_name, body) => {
    const { call } = await withFile();
    expect((await call("/reporter/current", putNote(body))).status).toBe(400);
  });

  it("refuses a note that is too big", async () => {
    const { call, hash } = await withFile();
    const note = { ...signedNote(1, hash), signature: "A".repeat(10_000) };
    expect((await call("/reporter/current", putNote(note))).status).toBe(413);
  });

  it("does not take away the file routes: a file is still served by its checksum", async () => {
    const { call, hash } = await withFile();
    expect((await call(`/reporter/${hash}`)).status).toBe(200);
    expect((await call("/reporter/latest")).status).toBe(404);
  });
});

describe("relay, the build stamp on the health check (automatic-updates)", () => {
  const withBuild = (build: string | undefined) => {
    const mailbox = new Mailbox({ shelf: new MemoryShelf(), now: () => 0 });
    return handle(new Request(`${BASE}/health`), {
      mailbox,
      writeKey: WRITE,
      readKey: READ,
      computerKey: COMPUTER,
      ...(build !== undefined ? { build } : {}),
    });
  };

  it("says which build is online, when the deploy stamped one", async () => {
    expect(await (await withBuild("a1b2c3d4e5")).json()).toEqual({ status: "ok", build: "a1b2c3d4e5" });
  });

  it("says nothing about a build that was not stamped, or is not a plain fingerprint", async () => {
    expect(await (await withBuild(undefined)).json()).toEqual({ status: "ok" });
    expect(await (await withBuild("")).json()).toEqual({ status: "ok" });
    expect(await (await withBuild("<script>")).json()).toEqual({ status: "ok" });
  });
});
