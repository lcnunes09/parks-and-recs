import { describe, expect, it } from "vitest";
import { tickOf, type DaySettings, type LifeInput, type Lived } from "@parks-and-recs/core";
import { LifeHost } from "./life-host.ts";

// A few minutes after local midnight, so each new office's replay of today so far stays quick in tests.
const TEN_AM = new Date(2026, 11, 7, 0, 10, 0).getTime();
const MIDNIGHT = new Date(2026, 11, 7).getTime();
const settings: DaySettings = {
  seats: new Map([
    ["builder", 4],
    ["reviewer", 5],
  ]),
  canTalk: false,
};

/** A clock and timer the test moves by hand, so no test waits for real seconds. */
function fakeTime(start: number) {
  let now = start;
  let next: { run: () => void; at: number } | undefined;
  return {
    now: () => now,
    later: (run: () => void, ms: number) => {
      const timer = { run, at: now + ms };
      next = timer;
      return () => {
        if (next === timer) next = undefined;
      };
    },
    /** How long until the timer fires, or undefined if none is set. */
    waiting: () => (next === undefined ? undefined : next.at - now),
    /** Moves the clock to `ms` and fires the timer if it is due (late, like a busy computer, if `ms` is past it). */
    moveTo(ms: number) {
      now = ms;
      const due = next;
      if (due !== undefined && due.at <= now) {
        next = undefined;
        due.run();
      }
    },
  };
}

function hostAt(start: number, officeSeed = "office", history: readonly LifeInput[] = []) {
  const time = fakeTime(start);
  const lived: Lived[] = [];
  const host = new LifeHost({
    now: time.now,
    later: time.later,
    officeSeed,
    settings,
    history,
    onSecond: (second) => lived.push(second),
  });
  host.start();
  return { host, time, lived };
}

const builderIs = (state: "thinking" | "idle", at: number, id = "a"): LifeInput => ({
  at,
  id,
  kind: "status",
  agentId: "builder",
  state,
});
const thinking = (at: number, id = "a") => builderIs("thinking", at, id);

describe("LifeHost", () => {
  it("starts at the current second and ticks on the next whole second of real time", () => {
    const { host, time, lived } = hostAt(TEN_AM + 400);

    expect(host.frame().tick).toBe(tickOf(TEN_AM));
    expect(time.waiting()).toBe(600);

    time.moveTo(TEN_AM + 1_000);
    expect(host.frame().tick).toBe(tickOf(TEN_AM) + 1);
    expect(lived).toHaveLength(1);
    expect(time.waiting()).toBe(1_000);
  });

  it("lives every second it missed when the timer fires late, so the day never falls behind", () => {
    const { host, time, lived } = hostAt(TEN_AM);

    time.moveTo(TEN_AM + 3_200);

    expect(host.frame().tick).toBe(tickOf(TEN_AM) + 3);
    expect(lived).toHaveLength(3);
    expect(time.waiting()).toBe(800);
  });

  it("applies an input in the second it happened", () => {
    const { host, time } = hostAt(TEN_AM);
    host.add(thinking(TEN_AM + 1_500));

    time.moveTo(TEN_AM + 1_000);
    expect(host.frame().states.get("builder")).toBe("idle");
    time.moveTo(TEN_AM + 2_000);
    expect(host.frame().states.get("builder")).toBe("thinking");
  });

  it("Same seed: two offices given the same inputs in a different order live the same day", () => {
    const a = hostAt(TEN_AM);
    const b = hostAt(TEN_AM);
    const first = thinking(TEN_AM + 300, "a");
    const second = builderIs("idle", TEN_AM + 600, "b");
    a.host.add(first);
    a.host.add(second);
    b.host.add(second);
    b.host.add(first);

    for (let s = 1; s <= 90; s += 1) {
      a.time.moveTo(TEN_AM + s * 1_000);
      b.time.moveTo(TEN_AM + s * 1_000);
    }

    expect(b.host.frame()).toEqual(a.host.frame());
  });

  it("an office with another seed lives another day", () => {
    const a = hostAt(TEN_AM, "office");
    const b = hostAt(TEN_AM, "another office");
    a.time.moveTo(TEN_AM + 300_000);
    b.time.moveTo(TEN_AM + 300_000);

    expect(b.host.frame().world).not.toEqual(a.host.frame().world);
  });

  it("keeps today's inputs after their second, in case a late one means replaying", () => {
    const { host, time } = hostAt(TEN_AM);
    host.add(thinking(TEN_AM + 100));
    time.moveTo(TEN_AM + 1_000);

    expect(host.keptInputs()).toBe(1);
  });

  it("A late input: replays from a saved moment, ending where an office that heard it on time is", () => {
    const onTime = hostAt(TEN_AM);
    const late = hostAt(TEN_AM);
    onTime.host.add(thinking(TEN_AM + 2_500));
    for (let s = 1; s <= 30; s += 1) {
      onTime.time.moveTo(TEN_AM + s * 1_000);
      late.time.moveTo(TEN_AM + s * 1_000);
      if (s === 20) late.host.add(thinking(TEN_AM + 2_500));
    }

    expect(late.host.frame()).toEqual(onTime.host.frame());
  });

  it("A very late input, from long before the last ten minutes, still lands where it happened", () => {
    const onTime = hostAt(TEN_AM);
    const late = hostAt(TEN_AM);
    onTime.host.add(thinking(TEN_AM + 2_500));
    const end = TEN_AM + 15 * 60_000;
    onTime.time.moveTo(end);
    late.time.moveTo(end);
    late.host.add(thinking(TEN_AM + 2_500));

    expect(late.host.frame()).toEqual(onTime.host.frame());
  });

  it("After an update: a restarted office replays today so far and lives the same moment", () => {
    const busy = thinking(MIDNIGHT + 120_000);
    const ranAllDay = hostAt(MIDNIGHT);
    ranAllDay.host.add(busy);
    ranAllDay.time.moveTo(TEN_AM);

    const restarted = hostAt(TEN_AM, "office", [busy]);

    expect(restarted.host.frame()).toEqual(ranAllDay.host.frame());
  });

  it("ignores inputs from yesterday", () => {
    const { host, time } = hostAt(TEN_AM);
    host.add(thinking(MIDNIGHT - 5_000));
    time.moveTo(TEN_AM + 2_000);

    expect(host.frame().states.get("builder")).toBe("idle");
  });

  it("Away for an hour: when the computer was busy or asleep, it lives the hour and tells the page only the latest second", () => {
    const steady = hostAt(TEN_AM);
    const asleep = hostAt(TEN_AM);
    for (let s = 1; s <= 3_600; s += 1) steady.time.moveTo(TEN_AM + s * 1_000);

    asleep.time.moveTo(TEN_AM + 3_600_000);

    expect(asleep.host.frame()).toEqual(steady.host.frame());
    expect(asleep.lived).toHaveLength(1);
    expect(asleep.lived[0]?.frame.tick).toBe(tickOf(TEN_AM) + 3_600);
  });

  it("keeps ten minutes of moments every ten seconds and one a minute before that, not every second", () => {
    const { host, time } = hostAt(TEN_AM);
    time.moveTo(TEN_AM + 2 * 3_600_000);

    // Since midnight: 130 minutes, so about 130 one-a-minute moments, plus 50 more from the last ten minutes
    // (every ten seconds, less the minute marks already counted), and the day's first frame.
    expect(host.savedMoments()).toBeGreaterThan(175);
    expect(host.savedMoments()).toBeLessThan(185);
  });

  it("starts the next day fresh at midnight and forgets the day before", () => {
    const lateEvening = new Date(2026, 11, 7, 23, 59, 50).getTime();
    const { host, time } = hostAt(lateEvening, "office", [thinking(lateEvening - 1_000)]);
    time.moveTo(lateEvening + 20_000);

    expect(host.frame().states.get("builder")).toBe("thinking");
    expect(host.savedMoments()).toBeLessThanOrEqual(3);
    host.add(thinking(lateEvening + 5_000, "too-late"));
    expect(host.keptInputs()).toBe(0);
  }, 30_000);

  it("stops ticking once stopped", () => {
    const { host, time } = hostAt(TEN_AM);
    host.stop();

    expect(time.waiting()).toBeUndefined();
    time.moveTo(TEN_AM + 5_000);
    expect(host.frame().tick).toBe(tickOf(TEN_AM));
  });
});
