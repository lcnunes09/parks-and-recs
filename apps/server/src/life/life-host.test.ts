import { describe, expect, it } from "vitest";
import { tickOf, type DaySettings, type LifeInput, type Lived } from "@parks-and-recs/core";
import { LifeHost } from "./life-host.ts";

const TEN_AM = new Date(2026, 11, 7, 10, 0, 0).getTime();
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

function hostAt(start: number, officeSeed = "office") {
  const time = fakeTime(start);
  const lived: Lived[] = [];
  const host = new LifeHost({
    now: time.now,
    later: time.later,
    officeSeed,
    settings,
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

  it("forgets inputs once their second has been lived", () => {
    const { host, time } = hostAt(TEN_AM);
    host.add(thinking(TEN_AM + 100));
    time.moveTo(TEN_AM + 1_000);

    expect(host.waitingInputs()).toBe(0);
  });

  it("for now, takes an input that arrives after its second in the next second (replay comes next)", () => {
    const { host, time } = hostAt(TEN_AM);
    time.moveTo(TEN_AM + 2_000);
    host.add(thinking(TEN_AM + 500));

    time.moveTo(TEN_AM + 3_000);
    expect(host.frame().states.get("builder")).toBe("thinking");
  });

  it("stops ticking once stopped", () => {
    const { host, time } = hostAt(TEN_AM);
    host.stop();

    expect(time.waiting()).toBeUndefined();
    time.moveTo(TEN_AM + 5_000);
    expect(host.frame().tick).toBe(tickOf(TEN_AM));
  });
});
