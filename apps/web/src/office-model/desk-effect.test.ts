import { describe, expect, it } from "vitest";
import type { AgentView } from "@parks-and-recs/core";
import { deskEffect, effectMotionAt, GLOW } from "./desk-effect.ts";
import { seenKey } from "./for-you.ts";

const agent = (state: AgentView["state"], tool?: string): AgentView => ({
  agentId: "builder",
  state,
  since: 1_000,
  ...(tool !== undefined ? { tool } : {}),
});
const NONE_SEEN: ReadonlySet<string> = new Set();

describe("deskEffect: what the desk shows (show-tool-effects)", () => {
  it.each([
    ["Grep", "search"],
    ["Edit", "edit"],
    ["Bash", "run"],
    ["apply_patch", "edit"],
    ["Read", "none"],
  ])("using %s at the desk shows %s", (tool, effect) => {
    expect(deskEffect(agent("calling_tool", tool), NONE_SEEN, true)).toBe(effect);
  });

  it("the effect ends with the tool: thinking shows nothing", () => {
    expect(deskEffect(agent("thinking", "Grep"), NONE_SEEN, true)).toBe("none");
  });

  it("away from the desk (walking) a tool shows no effect", () => {
    expect(deskEffect(agent("calling_tool", "Bash"), NONE_SEEN, false)).toBe("none");
  });

  it("the glow stays under the chair while the agent is at the café", () => {
    expect(deskEffect(agent("replied"), NONE_SEEN, false)).toBe("glow");
  });

  it("an answer waiting for you glows until you press Got it", () => {
    const sam = agent("replied");
    expect(deskEffect(sam, NONE_SEEN, true)).toBe("glow");
    expect(deskEffect(sam, new Set([seenKey(sam)]), true)).toBe("none");
  });

  it("waiting for your OK never glows: it has the orange ring instead", () => {
    expect(deskEffect(agent("blocked", "Bash"), NONE_SEEN, true)).toBe("none");
  });

  it.each([["done"], ["idle"], ["handoff"], ["clocked_out"]] as const)("%s shows nothing", (state) => {
    expect(deskEffect(agent(state), NONE_SEEN, true)).toBe("none");
  });
});

describe("effectMotionAt: the moving part of each effect", () => {
  const times = [0.1, 0.7, 1.9, 3.3];

  it("moves with motion allowed", () => {
    for (const effect of ["search", "edit", "run", "glow"] as const) {
      const values = new Set(times.map((t) => effectMotionAt(effect, t, false)));
      expect(values.size, effect).toBeGreaterThan(1);
    }
  });

  it("is still, and still visible, with reduced motion", () => {
    for (const effect of ["search", "edit", "run", "glow"] as const) {
      const values = new Set(times.map((t) => effectMotionAt(effect, t, true)));
      expect(values.size, effect).toBe(1);
    }
    expect(effectMotionAt("run", 0.3, true)).toBe(1); // the cursor stays lit
    expect(effectMotionAt("glow", 0.3, true)).toBe(GLOW.opacity);
  });

  it("sparks rise between 0 and 1, the cursor is on or off, the glow stays soft", () => {
    for (const t of times) {
      const rise = effectMotionAt("edit", t, false);
      expect(rise).toBeGreaterThanOrEqual(0);
      expect(rise).toBeLessThan(1);
      expect([0, 1]).toContain(effectMotionAt("run", t, false));
      expect(effectMotionAt("glow", t, false)).toBeLessThanOrEqual(GLOW.opacity + GLOW.breath);
    }
    expect(effectMotionAt("none", 1, false)).toBe(0);
  });

  it("the glow is calmer than the Needs you ring (never above 0.45)", () => {
    expect(GLOW.opacity + GLOW.breath).toBeLessThanOrEqual(0.45);
  });
});
