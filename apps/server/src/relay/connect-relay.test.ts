import type { AgentEvent } from "@parks-and-recs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { T0 } from "../test-support/events.ts";
import { connectRelay } from "./connect-relay.ts";
import type { NotesPage } from "./relay-collector.ts";

const sharing = { computerKey: "c".repeat(43), device: "Ahsoka", installId: "inst_mine" };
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

function wire(pages: NotesPage[], withSharing = true) {
  const recorded: AgentEvent[] = [];
  const sent: object[][] = [];
  const said: string[] = [];
  const relay = connectRelay({
    ...(withSharing ? { sharing } : {}),
    record: (e) => {
      recorded.push(e);
      return "recorded";
    },
    now: () => T0,
    say: (message) => said.push(message),
    fetchNotes: () => Promise.resolve(pages.shift() ?? { notes: [] }),
    send: (notes) => {
      sent.push(notes);
      return Promise.resolve();
    },
  });
  return { relay, recorded, sent, said };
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
    expect(sent).toEqual([[{ ...event("e1"), device: "Ahsoka", installId: "inst_mine" }]]);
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
    const clash = event("x", { device: "Ahsoka", installId: "inst_other", runsIn: "terminal" });
    const { relay, sent, said } = wire([{ notes: [{ seq: 1, note: clash }] }]);
    await vi.advanceTimersByTimeAsync(0);

    relay.record(event("e1"));
    await vi.advanceTimersByTimeAsync(5_000);
    relay.stop();

    expect(sent).toEqual([]);
    expect(said).toEqual([
      'Another computer already shares as "Ahsoka". Set OFFICE_DEVICE in office.env to a different name, then restart the office.',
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
