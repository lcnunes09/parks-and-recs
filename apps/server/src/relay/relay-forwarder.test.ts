import type { AgentEvent } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { RelayUnavailableError } from "./backoff.ts";
import { T0 } from "../test-support/events.ts";
import {
  BATCH,
  ERROR_DELAY_MS,
  FLUSH_DELAY_MS,
  MAX_AGE_MS,
  postToRelay,
  RelayForwarder,
  startForwarding,
} from "./relay-forwarder.ts";

const sharing = { computerKey: "c".repeat(43), device: "Home-PC", installId: "inst_a" };

const event = (eventId: string, extra: Partial<AgentEvent> = {}): AgentEvent => ({
  eventId,
  agentId: "builder",
  sessionId: "session_1",
  project: "parks-and-recs",
  type: "tool_started",
  tool: "Edit",
  occurredAt: "2026-12-05T03:00:00-07:00",
  source: "claude_code_hook",
  runsIn: "terminal",
  ...extra,
});

function forwarder(results: (Error | undefined)[] = []) {
  let now = T0;
  const sent: object[][] = [];
  const f = new RelayForwarder({
    sharing,
    now: () => now,
    send: (notes) => {
      sent.push(notes);
      const next = results.shift();
      return next ? Promise.reject(next) : Promise.resolve();
    },
  });
  return { f, sent, advance: (ms: number) => (now += ms) };
}

describe("RelayForwarder", () => {
  it("Work on the laptop shows on the desk PC: sends this computer's note with its name and install id", async () => {
    const { f, sent } = forwarder();
    f.allow();
    f.enqueue(event("e1"));

    expect(await f.flushOnce()).toBe(FLUSH_DELAY_MS);
    expect(sent).toEqual([[{ ...event("e1"), device: "Home-PC", installId: "inst_a" }]]);
  });

  it("The topic stays home: the forwarded note has no topic", async () => {
    const { f, sent } = forwarder();
    f.allow();
    f.enqueue(event("e1", { topic: "Fix the sofa" }));
    await f.flushOnce();

    expect(JSON.stringify(sent)).not.toContain("sofa");
  });

  it("sends at most 20 notes at a time, and goes again at once when more are waiting", async () => {
    const { f, sent } = forwarder();
    f.allow();
    for (let n = 0; n < BATCH + 5; n += 1) f.enqueue(event(`e${String(n)}`));

    expect(await f.flushOnce()).toBe(0);
    expect(await f.flushOnce()).toBe(FLUSH_DELAY_MS);
    expect(sent.map((batch) => batch.length)).toEqual([BATCH, 5]);
  });

  it("never sends on a note that came from another computer or the cloud", async () => {
    const { f, sent } = forwarder();
    f.allow();
    f.enqueue(event("other", { device: "Laptop" }));
    f.enqueue(event("cloud", { runsIn: "cloud" }));
    await f.flushOnce();

    expect(sent).toEqual([]);
  });

  it("holds notes until the office has checked that no other computer uses its name", async () => {
    const { f, sent } = forwarder();
    f.enqueue(event("e1"));

    expect(await f.flushOnce()).toBe(FLUSH_DELAY_MS);
    expect(sent).toEqual([]);
    f.allow();
    await f.flushOnce();
    expect(sent).toHaveLength(1);
  });

  it("Same name on two computers: once refused, it never sends", async () => {
    const { f, sent } = forwarder();
    f.enqueue(event("e1"));
    f.refuse();
    f.allow();
    f.enqueue(event("e2"));
    await f.flushOnce();

    expect(sent).toEqual([]);
  });

  it("Relay down: keeps the notes and tries again, waiting longer each time, dropping any older than a few minutes", async () => {
    const { f, sent, advance } = forwarder([new Error("offline"), new Error("offline")]);
    f.allow();
    f.enqueue(event("old"));
    expect(await f.flushOnce()).toBe(ERROR_DELAY_MS);

    advance(MAX_AGE_MS - 1_000);
    f.enqueue(event("new"));
    expect(await f.flushOnce()).toBe(2 * ERROR_DELAY_MS);

    advance(2_000);
    await f.flushOnce();
    expect(sent.at(-1)?.map((n) => (n as AgentEvent).eventId)).toEqual(["new"]);
  });
});

describe("RelayForwarder, when the relay keeps failing", () => {
  it("waits longer after each failure in a row, obeys the relay's own advice, and starts over after a success", async () => {
    const { f } = forwarder([
      new Error("offline"),
      new Error("offline"),
      new RelayUnavailableError(503, 900_000),
      new Error("offline"),
      undefined,
      new Error("offline"),
    ]);
    f.allow();
    const waits: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      f.enqueue(event(`e${String(i)}`));
      waits.push(await f.flushOnce());
    }

    expect(waits).toEqual([30_000, 60_000, 900_000, 300_000, FLUSH_DELAY_MS, 30_000]);
  });
});

describe("postToRelay", () => {
  const settings = { url: "https://relay.example", readKey: "r".repeat(43) };

  it("posts the batch with the computer key", async () => {
    const seen: [string, RequestInit | undefined][] = [];
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
      seen.push([url, init]);
      return Promise.resolve(new Response("", { status: 202 }));
    });
    try {
      await postToRelay(settings, sharing)([{ eventId: "e1" }]);
    } finally {
      vi.unstubAllGlobals();
    }

    expect(seen[0]?.[0]).toBe("https://relay.example/notes");
    expect(seen[0]?.[1]).toMatchObject({
      method: "POST",
      headers: { authorization: `Bearer ${sharing.computerKey}`, "content-type": "application/json" },
      body: JSON.stringify([{ eventId: "e1" }]),
    });
  });

  it("fails when the relay is busy or says no, so the batch is tried again", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("too fast", { status: 429 })));
    try {
      await expect(postToRelay(settings, sharing)([{}])).rejects.toThrow("429");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("lets go of a batch the relay refuses as broken, so one bad note cannot block the rest", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("{}", { status: 400 })));
    try {
      await expect(postToRelay(settings, sharing)([{}])).resolves.toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("startForwarding", () => {
  it("keeps sending, waiting as each try says, until stopped", async () => {
    vi.useFakeTimers();
    try {
      const { f, sent } = forwarder();
      f.allow();
      const running = startForwarding(f);
      f.enqueue(event("e1"));
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS);
      expect(sent).toHaveLength(1);

      running.stop();
      f.enqueue(event("e2"));
      await vi.advanceTimersByTimeAsync(10 * FLUSH_DELAY_MS);
      expect(sent).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
