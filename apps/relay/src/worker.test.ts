import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Sql } from "./sql-shelf.ts";
import worker, { RelayMailbox, type Env } from "./worker.ts";

const WRITE = "w".repeat(43);
const READ = "r".repeat(43);
const COMPUTER = "c".repeat(43);

function nodeSql(): Sql {
  const db = new DatabaseSync(":memory:");
  return {
    exec: (query: string, ...bindings: unknown[]) => {
      const statement = db.prepare(query);
      const rows = /^\s*select/i.test(query)
        ? (statement.all(...(bindings as SQLInputValue[])) as Record<string, unknown>[])
        : (statement.run(...(bindings as SQLInputValue[])), []);
      return { toArray: () => rows };
    },
  };
}

/** A pretend Cloudflare: one mailbox object, reached by name like the real namespace. */
function cloudflare(keys: { WRITE_KEY?: string; READ_KEY?: string; COMPUTER_KEY?: string }) {
  const names: string[] = [];
  const env = { ...keys } as Env;
  const box = new RelayMailbox({ storage: { sql: nodeSql() } }, env);
  Object.assign(env, {
    MAILBOX: {
      idFromName: (name: string) => {
        names.push(name);
        return name;
      },
      get: () => ({ fetch: (request: Request) => box.fetch(request) }),
    },
  });
  return { env, names };
}

const note = {
  eventId: "e1",
  agentId: "cloud:abcd1234",
  sessionId: "s1",
  project: "parks-and-recs",
  type: "prompt_received",
  occurredAt: "2026-12-05T10:00:00-07:00",
  source: "claude_code_hook",
};

describe("the deployed relay, when its storage cannot be reached", () => {
  it("answers 503 with a Retry-After, never a crash, so offices wait instead of retrying fast (daily limit)", async () => {
    const env = {
      MAILBOX: {
        idFromName: (name: string) => name,
        get: () => ({
          fetch: () => Promise.reject(new Error("Exceeded allowed rows read in Durable Objects free tier")),
        }),
      },
    } as unknown as Env;

    const response = await worker.fetch(new Request("https://relay.example/notes?after=0"), env);

    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("900");
    expect(await response.text()).toBe("unavailable");
  });
});

describe("the deployed relay", () => {
  it("sends every request to the one mailbox, which takes a note with the write key and gives it back with the read key", async () => {
    const { env, names } = cloudflare({ WRITE_KEY: WRITE, READ_KEY: READ });

    const posted = await worker.fetch(
      new Request("https://relay.example/notes", {
        method: "POST",
        headers: { authorization: `Bearer ${WRITE}` },
        body: JSON.stringify(note),
      }),
      env,
    );
    const read = await worker.fetch(
      new Request("https://relay.example/notes?after=0", { headers: { authorization: `Bearer ${READ}` } }),
      env,
    );

    expect(posted.status).toBe(202);
    expect(await read.json()).toMatchObject({
      notes: [{ seq: 1, note: { agentId: "cloud:abcd1234", runsIn: "cloud" } }],
    });
    expect(new Set(names)).toEqual(new Set(["office"]));
  });

  it("takes a computer's batch with the COMPUTER_KEY secret (one-office)", async () => {
    const { env } = cloudflare({ WRITE_KEY: WRITE, READ_KEY: READ, COMPUTER_KEY: COMPUTER });

    const posted = await worker.fetch(
      new Request("https://relay.example/notes", {
        method: "POST",
        headers: { authorization: `Bearer ${COMPUTER}` },
        body: JSON.stringify([{ ...note, agentId: "builder", device: "Home-PC", installId: "inst_a" }]),
      }),
      env,
    );

    expect(posted.status).toBe(202);
  });

  it("fails closed: a relay deployed without its keys refuses everyone, but still answers the health check", async () => {
    const { env } = cloudflare({});

    const posted = await worker.fetch(
      new Request("https://relay.example/notes", {
        method: "POST",
        headers: { authorization: "Bearer " },
        body: "{}",
      }),
      env,
    );
    const health = await worker.fetch(new Request("https://relay.example/health"), env);

    expect(posted.status).toBe(401);
    expect(health.status).toBe(200);
  });
});

describe("the line an office listens on (cloud-status-in-real-time)", () => {
  /** A pretend Cloudflare with open lines: each one remembers what it was sent. */
  function withLines(sockets: { send: (text: string) => void }[]) {
    const env = { WRITE_KEY: WRITE, READ_KEY: READ } as Env;
    const box = new RelayMailbox({ storage: { sql: nodeSql() }, getWebSockets: () => sockets }, env);
    const post = (body: object) =>
      box.fetch(
        new Request("https://relay.example/notes", {
          method: "POST",
          headers: { authorization: `Bearer ${WRITE}` },
          body: JSON.stringify(body),
        }),
      );
    return { box, post };
  }
  const line = () => {
    const sent: string[] = [];
    return { sent, send: (text: string) => sent.push(text) };
  };

  it("tells every open line the number of the newest note, and nothing else about it", async () => {
    const [a, b] = [line(), line()];
    const { post } = withLines([a, b]);
    await post(note);
    await post({ ...note, eventId: "e2" });
    expect(a.sent).toEqual(['{"seq":1}', '{"seq":2}']);
    expect(b.sent).toEqual(['{"seq":1}', '{"seq":2}']);
  });

  it("still keeps the note when a line is broken", async () => {
    const broken = {
      send: () => {
        throw new Error("closed");
      },
    };
    const good = line();
    const { post, box } = withLines([broken, good]);
    expect((await post(note)).status).toBe(202);
    expect(good.sent).toEqual(['{"seq":1}']);
    const read = await box.fetch(
      new Request("https://relay.example/notes?after=0", { headers: { authorization: `Bearer ${READ}` } }),
    );
    expect(await read.json()).toMatchObject({ notes: [{ seq: 1 }] });
  });

  it("says nothing when nobody listens, and a note a cloud session sent is not repeated on the line", async () => {
    const lonely = withLines([]);
    expect((await lonely.post(note)).status).toBe(202);
    const a = line();
    await withLines([a]).post(note);
    expect(a.sent.join("")).not.toContain("prompt_received");
  });

  it("is not offered when Cloudflare cannot upgrade (an older relay answers 404 and the office keeps asking)", async () => {
    const { env } = cloudflare({ WRITE_KEY: WRITE, READ_KEY: READ });
    const response = await worker.fetch(
      new Request("https://relay.example/listen", {
        headers: { upgrade: "websocket", authorization: `Bearer ${READ}` },
      }),
      env,
    );
    expect(response.status).toBe(404);
  });

  describe("on Cloudflare (its WebSocket parts, pretended)", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    /** Cloudflare's two ends of a socket, and the response it understands (Node cannot make a 101). */
    function cloudflareSockets() {
      const ends = { client: { end: "client" }, server: { end: "server" } };
      vi.stubGlobal(
        "WebSocketPair",
        class {
          0 = ends.client;
          1 = ends.server;
        },
      );
      vi.stubGlobal(
        "WebSocketRequestResponsePair",
        class {
          constructor(
            readonly request: string,
            readonly response: string,
          ) {}
        },
      );
      return ends;
    }

    it("answers an upgrade by keeping one end here, asleep-able, and handing the other to the office", async () => {
      const ends = cloudflareSockets();
      const accepted: unknown[] = [];
      vi.stubGlobal(
        "Response",
        class {
          constructor(
            readonly body: unknown,
            readonly init: { status: number; webSocket?: unknown },
          ) {}
        },
      );
      const box = new RelayMailbox(
        { storage: { sql: nodeSql() }, acceptWebSocket: (socket) => accepted.push(socket) },
        { READ_KEY: READ } as Env,
      );
      const request = new Request("https://relay.example/listen", {
        headers: { upgrade: "websocket", authorization: `Bearer ${READ}` },
      });
      const response = (await box.fetch(request)) as unknown as {
        init: { status: number; webSocket: unknown };
      };
      expect(response.init.status).toBe(101);
      expect(response.init.webSocket).toBe(ends.client);
      expect(accepted).toEqual([ends.server]);
    });

    it("has the relay answer a ping with a pong by itself, so a quiet line never wakes it", () => {
      cloudflareSockets();
      const answers: { request: string; response: string }[] = [];
      new RelayMailbox(
        {
          storage: { sql: nodeSql() },
          setWebSocketAutoResponse: (pair) => answers.push(pair as { request: string; response: string }),
        },
        {} as Env,
      );
      expect(answers).toMatchObject([{ request: "ping", response: "pong" }]);
    });

    it("ignores what an office says on the line, and closes its end when the office closes", () => {
      const box = new RelayMailbox({ storage: { sql: nodeSql() } }, {} as Env);
      const closed: (number | undefined)[] = [];
      expect(() => {
        box.webSocketMessage();
      }).not.toThrow();
      box.webSocketClose({
        close: (code) => {
          closed.push(code);
        },
      });
      expect(closed).toEqual([1000]);
    });
  });
});
