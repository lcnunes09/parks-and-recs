import type { AgentEvent } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { MINUTE, T0 } from "../test-support/events.ts";
import {
  ERROR_DELAY_MS,
  fetchFromRelay,
  IDLE_DELAY_MS,
  POLL_DELAY_MS,
  RelayCollector,
  relaySettings,
  startCollecting,
  type NotesPage,
} from "./relay-collector.ts";

const note = (eventId: string, extra: Record<string, unknown> = {}) => ({
  eventId,
  agentId: "cloud:abc123",
  sessionId: "session_abc123",
  project: "parks-and-recs",
  type: "prompt_received",
  occurredAt: "2026-12-05T03:00:00-07:00",
  source: "claude_code_hook",
  ...extra,
});

function collector(pages: (NotesPage | Error)[]) {
  let now = T0;
  const asked: number[] = [];
  const recorded: AgentEvent[] = [];
  const c = new RelayCollector({
    fetchNotes: (after) => {
      asked.push(after);
      const next = pages.shift() ?? { notes: [] };
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    },
    record: (event) => {
      recorded.push(event);
    },
    now: () => now,
  });
  return { c, asked, recorded, advance: (ms: number) => (now += ms) };
}

describe("RelayCollector", () => {
  it("Live within seconds: records each new cloud note through the normal path, then asks again in 5 s", async () => {
    const { c, recorded } = collector([{ notes: [{ seq: 1, note: note("e1") }] }]);

    expect(await c.pollOnce()).toBe(POLL_DELAY_MS);
    expect(recorded.map((e) => [e.eventId, e.runsIn])).toEqual([["e1", "cloud"]]);
  });

  it("asks only for what is new, after the last note it saw", async () => {
    const { c, asked } = collector([{ notes: [{ seq: 7, note: note("e7") }] }, { notes: [] }]);
    await c.pollOnce();
    await c.pollOnce();

    expect(asked).toEqual([0, 7]);
  });

  it("catches up at once when a full page comes back", async () => {
    const notes = Array.from({ length: 500 }, (_, i) => ({ seq: i + 1, note: note(`e${String(i)}`) }));
    const { c } = collector([{ notes }]);

    expect(await c.pollOnce()).toBe(0);
  });

  it("checks each note with the office's own rules, and drops one that breaks them", async () => {
    const { c, recorded } = collector([
      {
        notes: [
          { seq: 1, note: note("e1", { agentId: "bad id!" }) },
          { seq: 2, note: note("e2") },
        ],
      },
    ]);
    await c.pollOnce();

    expect(recorded.map((e) => e.eventId)).toEqual(["e2"]);
  });

  it("never takes a topic from the relay", async () => {
    const { c, recorded } = collector([{ notes: [{ seq: 1, note: note("e1", { topic: "hello" }) }] }]);
    await c.pollOnce();
    expect(recorded[0]).not.toHaveProperty("topic");
  });

  it("No relay: backs off to 30 s when the relay cannot be reached, and keeps its place", async () => {
    const { c, asked } = collector([{ notes: [{ seq: 3, note: note("e3") }] }, new Error("offline")]);
    await c.pollOnce();

    expect(await c.pollOnce()).toBe(ERROR_DELAY_MS);
    await c.pollOnce();
    expect(asked).toEqual([0, 3, 3]);
  });

  it("slows to every 15 s after 10 quiet minutes, and speeds up again with the next note", async () => {
    const { c, advance } = collector([{ notes: [] }, { notes: [{ seq: 1, note: note("e1") }] }]);
    advance(10 * MINUTE);

    expect(await c.pollOnce()).toBe(IDLE_DELAY_MS);
    expect(await c.pollOnce()).toBe(POLL_DELAY_MS);
  });

  it("ignores a page that is not in the expected shape", async () => {
    const { c, recorded } = collector([{ notes: "nope" } as unknown as NotesPage]);
    expect(await c.pollOnce()).toBe(ERROR_DELAY_MS);
    expect(recorded).toEqual([]);
  });
});

describe("RelayCollector, shared between your computers (one-office)", () => {
  const own = { device: "Ahsoka", installId: "inst_mine" };
  const fromComputer = (eventId: string, device: string, installId: string) =>
    note(eventId, { agentId: "builder", device, installId, runsIn: "terminal" });

  function sharingCollector(pages: NotesPage[]) {
    const recorded: AgentEvent[] = [];
    const calls: string[] = [];
    const c = new RelayCollector({
      fetchNotes: () => Promise.resolve(pages.shift() ?? { notes: [] }),
      record: (event) => {
        recorded.push(event);
      },
      now: () => T0,
      own,
      onCaughtUp: () => calls.push("caught up"),
      onSameName: () => calls.push("same name"),
    });
    return { c, recorded, calls };
  }

  it("Work on the laptop shows on the desk PC: records another computer's note as that computer's work", async () => {
    const { c, recorded } = sharingCollector([
      { notes: [{ seq: 1, note: fromComputer("e1", "Laptop", "inst_other") }] },
    ]);
    await c.pollOnce();

    expect(recorded).toEqual([fromComputer("e1", "Laptop", "inst_other")]);
  });

  it("Reading its own note back: skips it, so the activity shows once", async () => {
    const { c, recorded } = sharingCollector([
      { notes: [{ seq: 1, note: fromComputer("e1", "Ahsoka", "inst_mine") }] },
    ]);
    await c.pollOnce();

    expect(recorded).toEqual([]);
  });

  it("says once when it has caught up, so the office can start sharing", async () => {
    const { c, calls } = sharingCollector([{ notes: [] }]);
    await c.pollOnce();
    await c.pollOnce();

    expect(calls).toEqual(["caught up"]);
  });

  it("Same name on two computers: another office using this name stops sharing before it starts", async () => {
    const { c, recorded, calls } = sharingCollector([
      { notes: [{ seq: 1, note: fromComputer("e1", "Ahsoka", "inst_someone_else") }] },
    ]);
    await c.pollOnce();

    expect(calls).toEqual(["same name"]);
    expect(recorded).toEqual([]);
  });
});

describe("relaySettings", () => {
  const key = "r".repeat(43);

  it("reads the relay address and read key from office.env", () => {
    expect(
      relaySettings(
        `OFFICE_TOKEN=x\nOFFICE_RELAY_URL=https://relay.example.workers.dev\nOFFICE_RELAY_READ_KEY=${key}\n`,
      ),
    ).toEqual({
      url: "https://relay.example.workers.dev",
      readKey: key,
    });
  });

  it.each([
    ["no relay set up", "OFFICE_TOKEN=x\n"],
    ["no read key", "OFFICE_RELAY_URL=https://relay.example\n"],
    ["not https", `OFFICE_RELAY_URL=http://relay.example\nOFFICE_RELAY_READ_KEY=${key}\n`],
    ["a short key", "OFFICE_RELAY_URL=https://relay.example\nOFFICE_RELAY_READ_KEY=short\n"],
  ])("is off when there is %s", (_why, text) => {
    expect(relaySettings(text)).toBeUndefined();
  });
});

describe("fetchFromRelay", () => {
  const settings = { url: "https://relay.example", readKey: "r".repeat(43) };

  it("asks for the notes after the cursor, with the read key", async () => {
    const seen: [string, RequestInit | undefined][] = [];
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
      seen.push([url, init]);
      return Promise.resolve(new Response(JSON.stringify({ notes: [] }), { status: 200 }));
    });
    try {
      expect(await fetchFromRelay(settings)(12)).toEqual({ notes: [] });
    } finally {
      vi.unstubAllGlobals();
    }

    expect(seen[0]?.[0]).toBe("https://relay.example/notes?after=12");
    expect(seen[0]?.[1]?.headers).toEqual({ authorization: `Bearer ${"r".repeat(43)}` });
  });

  it("fails when the relay says no", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("not allowed", { status: 401 })));
    try {
      await expect(fetchFromRelay(settings)(0)).rejects.toThrow("401");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("startCollecting", () => {
  it("keeps asking, waiting as each answer says, until stopped", async () => {
    vi.useFakeTimers();
    try {
      let asks = 0;
      const c = new RelayCollector({
        fetchNotes: () => {
          asks += 1;
          return Promise.resolve({ notes: [] });
        },
        record: () => undefined,
        now: () => T0,
      });
      const running = startCollecting(c);
      await vi.advanceTimersByTimeAsync(0);
      expect(asks).toBe(1);
      await vi.advanceTimersByTimeAsync(POLL_DELAY_MS);
      expect(asks).toBe(2);

      running.stop();
      await vi.advanceTimersByTimeAsync(10 * POLL_DELAY_MS);
      expect(asks).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
