import type { AgentEvent } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { MINUTE, T0 } from "../test-support/events.ts";
import { RelayUnavailableError } from "./backoff.ts";
import {
  ERROR_DELAY_MS,
  fetchFromRelay,
  IDLE_DELAY_MS,
  LISTENING_DELAY_MS,
  POLL_DELAY_MS,
  RelayCollector,
  RelayRefusedError,
  relaySettings,
  repeatedSettings,
  settingOf,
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

function collector(pages: (NotesPage | Error)[], listening?: () => boolean) {
  let now = T0;
  const asked: number[] = [];
  const recorded: AgentEvent[] = [];
  const flips: boolean[] = [];
  const c = new RelayCollector({
    onRefusedChange: (refused) => flips.push(refused),
    fetchNotes: (after) => {
      asked.push(after);
      const next = pages.shift() ?? { notes: [] };
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    },
    record: (event) => {
      recorded.push(event);
    },
    now: () => now,
    ...(listening ? { listening } : {}),
  });
  return { c, asked, recorded, flips, advance: (ms: number) => (now += ms) };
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

describe("RelayCollector, when the relay keeps failing", () => {
  it("waits longer after each failure in a row, up to 10 minutes, and starts over after a good answer", async () => {
    const down = () => new Error("offline");
    const { c } = collector([down(), down(), down(), down(), down(), down(), { notes: [] }, down()]);
    const waits: number[] = [];
    for (let i = 0; i < 8; i += 1) waits.push(await c.pollOnce());

    expect(waits).toEqual([30_000, 60_000, 120_000, 300_000, 600_000, 600_000, POLL_DELAY_MS, 30_000]);
  });

  it("obeys the relay when it asks for a longer wait", async () => {
    const { c } = collector([new RelayUnavailableError(503, 900_000)]);

    expect(await c.pollOnce()).toBe(900_000);
  });

  it("a refused key is still asked again every 30 s, so fixing the key shows up quickly", async () => {
    const { c } = collector([
      new RelayRefusedError(401),
      new RelayRefusedError(401),
      new RelayRefusedError(401),
    ]);

    expect([await c.pollOnce(), await c.pollOnce(), await c.pollOnce()]).toEqual([30_000, 30_000, 30_000]);
  });
});

describe("RelayCollector, when the relay refuses the read key", () => {
  it("Wrong read key: marks the office as refused and keeps asking every 30 s", async () => {
    const { c, flips } = collector([new RelayRefusedError(401)]);

    expect(c.refused).toBe(false);
    expect(await c.pollOnce()).toBe(ERROR_DELAY_MS);
    expect(c.refused).toBe(true);
    expect(flips).toEqual([true]);
  });

  it("Still wrong: says so only once, however many asks are refused", async () => {
    const { c, flips } = collector([
      new RelayRefusedError(401),
      new RelayRefusedError(401),
      new RelayRefusedError(403),
    ]);
    await c.pollOnce();
    await c.pollOnce();
    await c.pollOnce();

    expect(flips).toEqual([true]);
  });

  it("Fixed: the next good page clears it, once", async () => {
    const { c, flips, recorded } = collector([
      new RelayRefusedError(401),
      { notes: [{ seq: 1, note: note("e1") }] },
      { notes: [] },
    ]);
    await c.pollOnce();
    await c.pollOnce();
    await c.pollOnce();

    expect(c.refused).toBe(false);
    expect(flips).toEqual([true, false]);
    expect(recorded.map((e) => e.eventId)).toEqual(["e1"]);
  });

  it("Relay down: an unreachable relay is not a refused key, and does not clear one either", async () => {
    const down = collector([new Error("fetch failed")]);
    await down.c.pollOnce();
    expect(down.c.refused).toBe(false);
    expect(down.flips).toEqual([]);

    const refusedThenDown = collector([new RelayRefusedError(401), new Error("fetch failed")]);
    await refusedThenDown.c.pollOnce();
    await refusedThenDown.c.pollOnce();
    expect(refusedThenDown.c.refused).toBe(true);
    expect(refusedThenDown.flips).toEqual([true]);
  });

  it("a good answer while never refused says nothing", async () => {
    const { c, flips } = collector([{ notes: [] }]);
    await c.pollOnce();

    expect(flips).toEqual([]);
  });
});

describe("RelayCollector, shared between your computers (one-office)", () => {
  const own = { device: "Home-PC", installId: "inst_mine" };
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
      { notes: [{ seq: 1, note: fromComputer("e1", "Home-PC", "inst_mine") }] },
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
      { notes: [{ seq: 1, note: fromComputer("e1", "Home-PC", "inst_someone_else") }] },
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

describe("settingOf: reads office.env the way your shell does", () => {
  const good = "g".repeat(43);
  const old = "b".repeat(172);

  // The bug: a wrong key saved first, the right one added below it. `set -a; . office.env` (and so a manual
  // curl) used the last line, but the office used the first, so the relay kept refusing the office.
  it("uses the LAST line when a setting is written twice, like `. office.env` does", () => {
    const text = `OFFICE_RELAY_READ_KEY=${old}\nOFFICE_RELAY_READ_KEY=${good}\n`;
    expect(settingOf(text, "OFFICE_RELAY_READ_KEY")).toBe(good);
  });

  it.each([
    ["double quotes", `OFFICE_RELAY_READ_KEY="${good}"`],
    ["single quotes", `OFFICE_RELAY_READ_KEY='${good}'`],
    ["an export in front", `export OFFICE_RELAY_READ_KEY=${good}`],
    ["a comment after it", `OFFICE_RELAY_READ_KEY=${good} # new key`],
    ["Windows line endings", `OFFICE_RELAY_READ_KEY=${good}\r`],
    ["spaces around it", `  OFFICE_RELAY_READ_KEY=${good}  `],
  ])("gives the same value as the shell for a line with %s", (_why, line) => {
    expect(settingOf(`${line}\n`, "OFFICE_RELAY_READ_KEY")).toBe(good);
  });

  it("keeps an = inside the value", () => {
    expect(settingOf("A=b=c\n", "A")).toBe("b=c");
  });

  it("ignores a commented-out line and a setting with a longer name", () => {
    const text = `# OFFICE_RELAY_READ_KEY=${old}\nOFFICE_RELAY_READ_KEY_OLD=${old}\nOFFICE_RELAY_READ_KEY=${good}\n`;
    expect(settingOf(text, "OFFICE_RELAY_READ_KEY")).toBe(good);
  });

  it("is undefined when the setting is not there", () => {
    expect(settingOf("OFFICE_TOKEN=x\n", "OFFICE_RELAY_READ_KEY")).toBeUndefined();
  });

  it("the relay settings use the last read key too", () => {
    const text = `OFFICE_RELAY_URL=https://relay.example\nOFFICE_RELAY_READ_KEY=${old}\nOFFICE_RELAY_READ_KEY=${good}\n`;
    expect(relaySettings(text)?.readKey).toBe(good);
  });
});

describe("repeatedSettings", () => {
  it("names each setting written on more than one line, once, and never its value", () => {
    const text =
      "OFFICE_TOKEN=t\nOFFICE_RELAY_READ_KEY=a\n# OFFICE_DEVICE=x\nexport OFFICE_RELAY_READ_KEY=b\nOFFICE_RELAY_READ_KEY=c\n";
    expect(repeatedSettings(text)).toEqual(["OFFICE_RELAY_READ_KEY"]);
  });

  it("is empty for a tidy file", () => {
    expect(repeatedSettings("OFFICE_TOKEN=t\nOFFICE_RELAY_READ_KEY=a\n")).toEqual([]);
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

  it.each([401, 403])("fails with a refusal when the relay turns the read key away (%i)", async (status) => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("not allowed", { status })));
    try {
      const failure = fetchFromRelay(settings)(0);
      await expect(failure).rejects.toBeInstanceOf(RelayRefusedError);
      await expect(failure).rejects.toThrow(String(status));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("carries the relay's `Retry-After` on an unavailable answer", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(new Response("later", { status: 503, headers: { "retry-after": "900" } })),
    );
    try {
      const failure = fetchFromRelay(settings)(0);
      await expect(failure).rejects.toBeInstanceOf(RelayUnavailableError);
      await expect(failure).rejects.toMatchObject({ retryAfterMs: 900_000 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("fails with a plain error, not a refusal, when the relay is broken", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("oops", { status: 500 })));
    try {
      const failure = fetchFromRelay(settings)(0);
      await expect(failure).rejects.toThrow("500");
      await expect(failure).rejects.not.toBeInstanceOf(RelayRefusedError);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("RelayCollector with a line open (cloud-status-in-real-time)", () => {
  it("while the line is up, only asks again as a safety net, every 5 minutes", async () => {
    const { c } = collector([{ notes: [{ seq: 1, note: note("e1") }] }, { notes: [] }], () => true);
    expect(await c.pollOnce()).toBe(LISTENING_DELAY_MS);
    expect(await c.pollOnce()).toBe(LISTENING_DELAY_MS);
    expect(LISTENING_DELAY_MS).toBe(5 * MINUTE);
  });

  it("still asks again at once when a full page says there is more", async () => {
    const full = {
      notes: Array.from({ length: 500 }, (_, n) => ({ seq: n + 1, note: note(`e${String(n)}`) })),
    };
    const { c } = collector([full], () => true);
    expect(await c.pollOnce()).toBe(0);
  });

  it("when the line is down, asks every 5 s then every 15 s, as before", async () => {
    const { c, advance } = collector([{ notes: [{ seq: 1, note: note("e1") }] }, { notes: [] }], () => false);
    expect(await c.pollOnce()).toBe(POLL_DELAY_MS);
    advance(11 * MINUTE);
    expect(await c.pollOnce()).toBe(IDLE_DELAY_MS);
  });

  it("a relay that cannot be reached is still asked again in 30 s, line or not", async () => {
    const { c } = collector([new Error("down")], () => true);
    expect(await c.pollOnce()).toBe(ERROR_DELAY_MS);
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

describe("RelayCollector page batching", () => {
  it("records a whole page inside one batch, so the office works out what to show once", async () => {
    const order: string[] = [];
    const c = new RelayCollector({
      fetchNotes: () =>
        Promise.resolve({ notes: [1, 2, 3].map((n) => ({ seq: n, note: note(`e${String(n)}`) })) }),
      record: (event) => {
        order.push(`record ${event.eventId}`);
      },
      now: () => T0,
      batch: (run) => {
        order.push("batch start");
        run();
        order.push("batch end");
      },
    });
    await c.pollOnce();
    expect(order).toEqual(["batch start", "record e1", "record e2", "record e3", "batch end"]);
  });
});
