import type { AgentEvent } from "@parks-and-recs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { T0 } from "../test-support/events.ts";
import { connectRelay } from "./connect-relay.ts";
import { RelayRefusedError, type NotesPage } from "./relay-collector.ts";
import type { LineHandlers, LineSocket } from "./relay-listener.ts";

const sharing = { computerKey: "c".repeat(43), device: "Home-PC", installId: "inst_mine" };
const event = (eventId: string, extra: Partial<AgentEvent> = {}): AgentEvent => ({
  eventId,
  agentId: "builder",
  sessionId: "session_1",
  project: "parks-and-recs",
  type: "prompt_received",
  occurredAt: "2026-12-05T03:00:00-07:00",
  source: "claude_code_hook",
  ...extra,
});

function wire(pages: (NotesPage | Error)[], withSharing = true) {
  const recorded: AgentEvent[] = [];
  const sent: object[][] = [];
  const said: string[] = [];
  let changes = 0;
  const relay = connectRelay({
    onCloudCrewChange: () => {
      changes += 1;
    },
    ...(withSharing ? { sharing } : {}),
    record: (e) => {
      recorded.push(e);
      return "recorded";
    },
    now: () => T0,
    say: (message) => said.push(message),
    fetchNotes: () => {
      const next = pages.shift() ?? { notes: [] };
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    },
    send: (notes) => {
      sent.push(notes);
      return Promise.resolve();
    },
  });
  return { relay, recorded, sent, said, changes: () => changes };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("connectRelay", () => {
  it("Work on the laptop shows on the desk PC: this computer's notes are recorded here and sent on", async () => {
    vi.useFakeTimers();
    const { relay, recorded, sent } = wire([]);
    await vi.advanceTimersByTimeAsync(0);

    relay.record(event("e1"));
    await vi.advanceTimersByTimeAsync(1_000);
    relay.stop();

    expect(recorded.map((e) => e.eventId)).toEqual(["e1"]);
    expect(sent).toEqual([[{ ...event("e1"), device: "Home-PC", installId: "inst_mine" }]]);
  });

  it("does not send a note the office already had", async () => {
    vi.useFakeTimers();
    const recorded: string[] = [];
    const sent: object[][] = [];
    const relay = connectRelay({
      sharing,
      record: () => "duplicate",
      now: () => T0,
      say: () => undefined,
      fetchNotes: () => Promise.resolve({ notes: [] }),
      send: (notes) => {
        sent.push(notes);
        return Promise.resolve();
      },
    });
    await vi.advanceTimersByTimeAsync(0);
    relay.record(event("e1"));
    await vi.advanceTimersByTimeAsync(1_000);
    relay.stop();

    expect(recorded).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("Same name on two computers: says to choose a different name, and never sends", async () => {
    vi.useFakeTimers();
    const clash = event("x", { device: "Home-PC", installId: "inst_other", runsIn: "terminal" });
    const { relay, sent, said } = wire([{ notes: [{ seq: 1, note: clash }] }]);
    await vi.advanceTimersByTimeAsync(0);

    relay.record(event("e1"));
    await vi.advanceTimersByTimeAsync(5_000);
    relay.stop();

    expect(sent).toEqual([]);
    expect(said).toEqual([
      'Another computer already shares as "Home-PC". Set OFFICE_DEVICE in office.env to a different name, then restart the office.',
    ]);
  });

  it("Sharing not set up: collects cloud notes and sends nothing", async () => {
    vi.useFakeTimers();
    const { relay, sent } = wire([], false);
    await vi.advanceTimersByTimeAsync(0);
    relay.record(event("e1"));
    await vi.advanceTimersByTimeAsync(5_000);
    relay.stop();

    expect(sent).toEqual([]);
  });
});

describe("connectRelay, when the relay refuses the read key", () => {
  it("Wrong read key: says it once in the log, reports refused, and tells the windows", async () => {
    vi.useFakeTimers();
    const { relay, said, changes } = wire([new RelayRefusedError(401), new RelayRefusedError(401)], false);
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(30_000);

    expect(relay.refused()).toBe(true);
    expect(said.filter((line) => line.includes("refused"))).toEqual([
      "The relay refused this office's read key (OFFICE_RELAY_READ_KEY). Cloud work won't show until it matches the relay's READ_KEY. See docs/cloud-crew.md.",
    ]);
    expect(changes()).toBe(1);
    relay.stop();
  });

  it("Fixed: says the relay lets the office in again, and tells the windows", async () => {
    vi.useFakeTimers();
    const { relay, said, changes } = wire([new RelayRefusedError(401), { notes: [] }], false);
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(30_000);

    expect(relay.refused()).toBe(false);
    expect(said.at(-1)).toBe("The relay accepts this office's read key again.");
    expect(changes()).toBe(2);
    relay.stop();
  });

  it("never mentions the key itself", async () => {
    vi.useFakeTimers();
    const { relay, said } = wire([new RelayRefusedError(401)], false);
    await vi.advanceTimersByTimeAsync(0);
    relay.stop();

    expect(said.join(" ")).not.toContain("c".repeat(43));
  });
});

describe("connectRelay with a line to the relay (cloud-status-in-real-time)", () => {
  function wireLine(pages: (NotesPage | Error)[]) {
    const opened: LineHandlers[] = [];
    const asked: number[] = [];
    const said: string[] = [];
    const relay = connectRelay({
      record: () => "recorded",
      now: () => T0,
      say: (message) => said.push(message),
      fetchNotes: (after) => {
        asked.push(after);
        const next = pages.shift() ?? { notes: [] };
        return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
      },
      send: () => Promise.resolve(),
      openLine: (handlers): LineSocket => {
        opened.push(handlers);
        // a healthy relay answers every ping
        return {
          send: () => {
            handlers.onMessage("pong");
          },
          close: () => undefined,
        };
      },
    });
    return { relay, opened, asked, said };
  }
  const cloudNote = { notes: [{ seq: 1, note: event("c1", { agentId: "generalist" }) }] };

  it("News within a second: with the line up, a wake-up makes the office ask at once (after 250 ms to gather)", async () => {
    vi.useFakeTimers();
    const { relay, opened, asked } = wireLine([{ notes: [] }, cloudNote]);
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toHaveLength(1);

    opened[0]?.onOpen();
    await vi.advanceTimersByTimeAsync(0);
    asked.length = 0;
    opened[0]?.onMessage('{"seq":1}');
    opened[0]?.onMessage('{"seq":2}');
    await vi.advanceTimersByTimeAsync(249);
    expect(asked).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked).toHaveLength(1);
    relay.stop();
  });

  it("with the line up it does not ask every 5 s any more", async () => {
    vi.useFakeTimers();
    const { relay, opened, asked } = wireLine([]);
    await vi.advanceTimersByTimeAsync(0);
    opened[0]?.onOpen();
    await vi.advanceTimersByTimeAsync(0);
    asked.length = 0;
    await vi.advanceTimersByTimeAsync(4 * 60_000);
    expect(asked).toEqual([]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(asked).toHaveLength(1);
    relay.stop();
  });

  it("The line drops: asks straight away and goes back to asking every few seconds, and says so once", async () => {
    vi.useFakeTimers();
    const { relay, opened, asked, said } = wireLine([]);
    await vi.advanceTimersByTimeAsync(0);
    opened[0]?.onOpen();
    await vi.advanceTimersByTimeAsync(0);
    asked.length = 0;
    opened[0]?.onClose();
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(asked).toHaveLength(2);
    expect(said.filter((line) => line.includes("Listening") || line.includes("line to the relay"))).toEqual([
      "Listening to the relay for cloud news.",
      "The line to the relay dropped. Asking every few seconds until it is back.",
    ]);
    relay.stop();
  });

  it("Relay not updated: a line that never opens changes nothing and says nothing", async () => {
    vi.useFakeTimers();
    const { relay, opened, asked, said } = wireLine([]);
    await vi.advanceTimersByTimeAsync(0);
    opened[0]?.onClose();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(asked.length).toBeGreaterThanOrEqual(2);
    expect(said).toEqual([]);
    relay.stop();
  });
});
