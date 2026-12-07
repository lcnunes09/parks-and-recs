import { describe, expect, it } from "vitest";
import { breath, LIFE_POSES, motionAt, POSES, HIP_HEIGHT, SEATED } from "./poses.ts";

describe("POSES", () => {
  it("raises a hand with an orange ring when waiting for you", () => {
    expect(POSES.blocked).toMatchObject({ ring: true, motion: "waving" });
    expect(POSES.blocked.rightArm).toBeLessThan(-2.5);
  });

  it("types while using a tool and shows a thought bubble while thinking", () => {
    expect(POSES.calling_tool).toMatchObject({ seated: true, motion: "typing" });
    expect(POSES.thinking.thoughtBubble).toBe(true);
  });

  it("leaves the chair empty when off shift", () => {
    expect(POSES.clocked_out.present).toBe(false);
  });

  it("only rings for waiting for you", () => {
    expect(
      Object.entries(POSES)
        .filter(([, pose]) => pose.ring)
        .map(([state]) => state),
    ).toEqual(["blocked"]);
  });
});

describe("motionAt", () => {
  it("moves a little for typing, bobbing and waving", () => {
    expect(motionAt("typing", 0.1, false)).not.toBe(0);
    expect(motionAt("bobbing", 1, false)).not.toBe(0);
    expect(motionAt("waving", 0.3, false)).not.toBe(0);
    expect(motionAt("none", 1, false)).toBe(0);
  });

  it("never moves when the system asks for reduced motion", () => {
    for (const motion of ["typing", "bobbing", "waving", "none"] as const) {
      for (const t of [0.1, 0.5, 1.7]) expect(motionAt(motion, t, true)).toBe(0);
    }
  });
});

describe("LIFE_POSES", () => {
  it("walks standing with swinging arms, sits with hands down, and plays standing with a bat arm", () => {
    expect(LIFE_POSES.walking).toMatchObject({ present: true, seated: false, motion: "walking" });
    expect(LIFE_POSES.sitting).toMatchObject({ present: true, seated: true, motion: "none" });
    expect(LIFE_POSES.standing).toMatchObject({ present: true, seated: false, motion: "none" });
    expect(LIFE_POSES.playing).toMatchObject({ present: true, seated: false, motion: "playing" });
  });

  it("swings when walking or playing, and keeps still with reduced motion", () => {
    expect(Math.abs(motionAt("walking", 0.2, false))).toBeGreaterThan(0);
    expect(Math.abs(motionAt("playing", 0.2, false))).toBeGreaterThan(0);
    expect(motionAt("walking", 0.2, true)).toBe(0);
  });
});

describe("sitting", () => {
  // A leg hangs straight down from the hip; sitting turns it about the x axis by SEATED.legTurn.
  const legEnd = (turn: number) => ({ y: -Math.cos(turn), z: -Math.sin(turn) });

  it("puts the legs in front of the body, the way the face looks (−z), so a sofa is behind them", () => {
    expect(legEnd(SEATED.legTurn).z).toBeLessThan(-0.8);
  });

  it("lets the feet hang a little towards the floor", () => {
    expect(legEnd(SEATED.legTurn).y).toBeLessThan(0);
  });

  it("sits on a seat about half a unit high, like the desk chairs and the sofa", () => {
    expect(HIP_HEIGHT + SEATED.drop).toBeGreaterThan(0.45);
    expect(HIP_HEIGHT + SEATED.drop).toBeLessThan(0.55);
  });
});

describe("breath: the lantern over a waiting desk (spec: needs-you-alert)", () => {
  it("glows slowly brighter and dimmer, never below three quarters, so it never blinks", () => {
    const glows = Array.from({ length: 64 }, (_, i) => breath(i * 0.1, false));
    expect(Math.min(...glows)).toBeGreaterThanOrEqual(0.75);
    expect(Math.max(...glows)).toBeLessThanOrEqual(1);
    expect(Math.max(...glows) - Math.min(...glows)).toBeGreaterThan(0.2);
    // Slow: a tenth of a second changes it only a little.
    for (let i = 1; i < glows.length; i += 1) {
      expect(Math.abs((glows.at(i) ?? 0) - (glows.at(i - 1) ?? 0))).toBeLessThan(0.05);
    }
  });

  it("Reduced motion: shines steadily", () => {
    expect(new Set([0, 0.7, 1.6, 2.9].map((t) => breath(t, true)))).toEqual(new Set([1]));
  });
});
