import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { describe, expect, it } from "vitest";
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
