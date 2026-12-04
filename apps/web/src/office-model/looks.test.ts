import { ACCESSORIES, HAIR_STYLES } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { defaultLook, lookFor } from "./looks.ts";

describe("defaultLook", () => {
  it("picks the same look from the same name every time", () => {
    expect(defaultLook("researcher")).toEqual(defaultLook("researcher"));
  });

  it("gives different names different looks", () => {
    const looks = ["builder", "reviewer", "qa-tester", "spec-writer", "ux-designer"].map((id) =>
      JSON.stringify(defaultLook(id)),
    );

    expect(new Set(looks).size).toBeGreaterThan(1);
  });

  it("only picks colours, styles and accessories the office can draw", () => {
    for (const id of ["a", "b", "c", "researcher", "inbox-manager", "x-123"]) {
      const look = defaultLook(id);
      expect(look.skin).toMatch(/^#[0-9a-f]{6}$/);
      expect(look.hair).toMatch(/^#[0-9a-f]{6}$/);
      expect(look.shirt).toMatch(/^#[0-9a-f]{6}$/);
      expect(HAIR_STYLES).toContain(look.style);
      expect(ACCESSORIES).toContain(look.accessory);
    }
  });
});

describe("lookFor", () => {
  it("uses what the roster sets and fills the rest from the name", () => {
    const look = lookFor({ agentId: "reviewer", look: { style: "pony", accessory: "glasses" } });

    expect(look).toEqual({ ...defaultLook("reviewer"), style: "pony", accessory: "glasses" });
  });

  it("uses the default look when the roster sets none", () => {
    expect(lookFor({ agentId: "builder" })).toEqual(defaultLook("builder"));
  });

  it("ignores anything it cannot draw, even if it reaches the page", () => {
    const look = lookFor({
      agentId: "builder",
      look: { skin: "red;x", hair: "#123456", style: "mohawk", accessory: "crown", shirt: "url(x)" },
    });

    expect(look).toEqual({ ...defaultLook("builder"), hair: "#123456" });
  });
});
