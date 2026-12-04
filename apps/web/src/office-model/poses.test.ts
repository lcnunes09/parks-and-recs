import { describe, expect, it } from "vitest";
import { motionAt, POSES } from "./poses.ts";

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
