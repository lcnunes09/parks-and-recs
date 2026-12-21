import { describe, expect, it } from "vitest";
import { placeForSeat } from "../view/places.ts";
import { CEO_HOME } from "../life/ceo.ts";
import { DOOR } from "../life/paths.ts";
import { PET_SPOTS } from "../life/pets.ts";
import { furnitureFor, insideAny } from "../life/obstacles.ts";
import { SPOTS } from "../life/spots.ts";
import {
  GLANCE_FIRST_SECONDS,
  GLANCE_SECONDS,
  QUEUE_COUNTER,
  glanceLooking,
  lampStates,
  screenView,
  screenWords,
  shouldChime,
  sirenGlow,
  type ScreenAsk,
} from "./siren.ts";

const ask = (title: string, kind = "Needs your OK"): ScreenAsk => ({ title, kind });

describe("the wall screen (spec: office-siren, A wall screen lists the first three asks)", () => {
  it("lists up to three asks in the order given, each with its kind of ask", () => {
    const view = screenView(3, [ask("Build A"), ask("Spec B", "Has a question"), ask("QA C")]);
    expect(view).toEqual({
      empty: false,
      lines: [ask("Build A"), ask("Spec B", "Has a question"), ask("QA C")],
      more: 0,
    });
  });

  it("with five asks shows the first three and '+2 more'", () => {
    const rows = ["a", "b", "c", "d", "e"].map((t) => ask(t));
    const view = screenView(5, rows);
    expect(view.lines.map((l) => l.title)).toEqual(["a", "b", "c"]);
    expect(view.more).toBe(2);
  });

  it("answering the first moves the others up", () => {
    const rows = ["a", "b", "c", "d"].map((t) => ask(t));
    expect(screenView(3, rows.slice(1)).lines.map((l) => l.title)).toEqual(["b", "c", "d"]);
  });

  it("with none reads as empty", () => {
    expect(screenView(0, [])).toEqual({ empty: true, lines: [], more: 0 });
  });

  it("counts asks it has no row for (a model question) as 'more', never loses them", () => {
    expect(screenView(3, [ask("a"), ask("b")])).toEqual({
      empty: false,
      lines: [ask("a"), ask("b")],
      more: 1,
    });
  });

  it("cuts a long title with an ellipsis", () => {
    const long = "x".repeat(80);
    const title = screenView(1, [ask(long)]).lines.at(0)?.title ?? "";
    expect(title.length).toBeLessThanOrEqual(30);
    expect(title.endsWith("…")).toBe(true);
  });
});

describe("the screen in words (for a screen reader)", () => {
  it("says the count and the lines, then '+N more'", () => {
    const view = screenView(
      5,
      ["a", "b", "c", "d"].map((t) => ask(t, "Has a question")),
    );
    expect(screenWords(5, view)).toBe(
      "5 asks waiting: a, Has a question; b, Has a question; c, Has a question; +2 more",
    );
  });
  it("says one ask in the singular", () => {
    expect(screenWords(1, screenView(1, [ask("a")]))).toBe("1 ask waiting: a, Needs your OK");
  });
  it("says nothing is waiting", () => {
    expect(screenWords(0, screenView(0, []))).toBe("Nothing is waiting");
  });
});

describe("the siren lamp (silent, slow pulse, steady with reduced motion)", () => {
  it("is off at 0", () => {
    expect(sirenGlow(0, 0.25, false)).toBe(0);
    expect(sirenGlow(0, 0.25, true)).toBe(0);
  });

  it("pulses once a second while asks wait", () => {
    expect(sirenGlow(1, 0.25, false)).toBeCloseTo(sirenGlow(1, 1.25, false));
    expect(sirenGlow(1, 0.25, false)).not.toBeCloseTo(sirenGlow(1, 0.75, false));
    for (let t = 0; t < 2; t += 0.1) {
      expect(sirenGlow(3, t, false)).toBeGreaterThan(0.2);
      expect(sirenGlow(3, t, false)).toBeLessThanOrEqual(1);
    }
  });

  it("shines steadily with reduced motion", () => {
    expect(sirenGlow(2, 0.1, true)).toBe(1);
    expect(sirenGlow(2, 0.6, true)).toBe(1);
  });
});

describe("the green lamp (steady, own switch, never part of the count)", () => {
  it("shines while something is ready and the switch is on", () => {
    expect(lampStates({ count: 0, ready: 2, greenLamp: true }).green).toBe(true);
  });
  it("is off when none is ready (or GitHub cannot be read)", () => {
    expect(lampStates({ count: 4, ready: 0, greenLamp: true }).green).toBe(false);
  });
  it("stays dark when switched off, whatever is ready", () => {
    expect(lampStates({ count: 0, ready: 5, greenLamp: false }).green).toBe(false);
  });
  it("never changes the siren", () => {
    expect(lampStates({ count: 0, ready: 3, greenLamp: true }).siren).toBe(false);
    expect(lampStates({ count: 1, ready: 0, greenLamp: true }).siren).toBe(true);
  });
});

describe("her avatar's glance (spec: The owner's avatar looks at the screen)", () => {
  it("looks for about 20 seconds when the siren comes on", () => {
    expect(GLANCE_FIRST_SECONDS).toBe(20);
    expect(glanceLooking(0)).toBe(true);
    expect(glanceLooking(19_000)).toBe(true);
    expect(glanceLooking(21_000)).toBe(false);
  });

  it("then glances once a minute for a few seconds", () => {
    expect(glanceLooking(60_500)).toBe(true);
    expect(glanceLooking(60_000 + GLANCE_SECONDS * 1000 + 500)).toBe(false);
    expect(glanceLooking(5 * 60_000 + 1000)).toBe(true);
    expect(glanceLooking(5 * 60_000 + 30_000)).toBe(false);
  });

  it("looks away when nothing waits", () => {
    expect(glanceLooking(undefined)).toBe(false);
  });
});

describe("the chime (a switch, off by default, only on a rise)", () => {
  const on = { chime: true, quietUntil: null };
  it("plays when the count rises and the chime is on", () => {
    expect(shouldChime({ before: 1, now: 2, settings: on, at: 1000 })).toBe(true);
  });
  it("never plays on the first reading", () => {
    expect(shouldChime({ before: undefined, now: 3, settings: on, at: 1000 })).toBe(false);
  });
  it("never plays when the count stays or falls", () => {
    expect(shouldChime({ before: 2, now: 2, settings: on, at: 1000 })).toBe(false);
    expect(shouldChime({ before: 3, now: 1, settings: on, at: 1000 })).toBe(false);
  });
  it("is silent by default", () => {
    expect(shouldChime({ before: 0, now: 1, settings: { chime: false, quietUntil: null }, at: 1 })).toBe(
      false,
    );
  });
  it("is silent during Quiet for 1 h, and plays again after it", () => {
    const quiet = { chime: true, quietUntil: 10 * 60_000 + 3_600_000 };
    expect(shouldChime({ before: 0, now: 1, settings: quiet, at: 10 * 60_000 })).toBe(false);
    expect(shouldChime({ before: 0, now: 1, settings: quiet, at: quiet.quietUntil + 1 })).toBe(true);
  });
});

describe("where the counter stands", () => {
  it("is on the open floor: clear of every desk, chair, seat, pet spot, the door and her spot", () => {
    const seats = Array.from({ length: 12 + 8 }, (_, seat) => placeForSeat(seat));
    const points = [...seats, ...SPOTS.flatMap((s) => s.seats), ...PET_SPOTS, DOOR, CEO_HOME];
    const counter = { ...QUEUE_COUNTER.footprint };
    for (const point of points) {
      expect(
        Math.abs(point.x - counter.x) < counter.w / 2 + 0.6 &&
          Math.abs(point.z - counter.z) < counter.d / 2 + 0.6,
        JSON.stringify(point),
      ).toBe(false);
    }
  });

  it("is a piece of furniture people walk round, and no other piece overlaps it", () => {
    const others = furnitureFor(0).filter(
      (p) => p.x === QUEUE_COUNTER.footprint.x && p.z === QUEUE_COUNTER.footprint.z,
    );
    expect(others).toHaveLength(1);
    const { x, z } = QUEUE_COUNTER.footprint;
    const rest = furnitureFor(0).filter((p) => p.x !== x || p.z !== z);
    expect(insideAny({ x, z }, rest, 0.3)).toBe(false);
  });
});
