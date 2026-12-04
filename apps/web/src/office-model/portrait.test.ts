import { describe, expect, it } from "vitest";
import { CEO_LOOK, type FullLook } from "./looks.ts";
import { PORTRAIT_SIZE, portraitShapes, type Shape } from "./portrait.ts";

const base: FullLook = {
  skin: "#e8b896",
  hair: "#2b1d14",
  style: "short",
  accessory: "none",
  shirt: "#2e9a95",
};
const fills = (shapes: readonly Shape[]) => shapes.map((s) => ("fill" in s ? s.fill : s.stroke));
const count = (shapes: readonly Shape[], colour: string) => fills(shapes).filter((c) => c === colour).length;

describe("portraitShapes", () => {
  it("draws the same face for the same look, every time", () => {
    expect(portraitShapes(base)).toEqual(portraitShapes(base));
  });

  it("uses the agent's skin for the face and their shirt for the shoulders", () => {
    const shapes = portraitShapes(base);
    expect(fills(shapes)).toContain(base.skin);
    expect(fills(shapes)).toContain(base.shirt);
  });

  it("draws each hair style differently, like the 3D character", () => {
    const styles = (["short", "long", "bun", "pony", "afro"] as const).map((style) =>
      JSON.stringify(portraitShapes({ ...base, style })),
    );
    // A ponytail hangs behind the head, so from the front it looks like short hair.
    expect(new Set(styles).size).toBe(4);
    expect(
      portraitShapes({ ...base, style: "afro" }).some((s) => s.kind === "circle" && s.fill === base.hair),
    ).toBe(true);
    expect(count(portraitShapes({ ...base, style: "long" }), base.hair)).toBeGreaterThan(
      count(portraitShapes(base), base.hair),
    );
  });

  it("adds glasses, headphones or a beanie on top of the face", () => {
    const plain = portraitShapes(base);
    for (const accessory of ["glasses", "headphones", "beanie"] as const) {
      const withIt = portraitShapes({ ...base, accessory });
      expect(withIt.length).toBeGreaterThan(plain.length);
    }
    expect(portraitShapes({ ...base, accessory: "headphones" }).some((s) => s.kind === "line")).toBe(true);
  });

  it("keeps every shape inside the picture", () => {
    for (const style of ["short", "long", "bun", "pony", "afro"] as const) {
      for (const shape of portraitShapes({ ...base, style, accessory: "beanie" })) {
        if (shape.kind === "rect") {
          expect(shape.x).toBeGreaterThanOrEqual(-PORTRAIT_SIZE);
          expect(shape.x + shape.width).toBeLessThanOrEqual(PORTRAIT_SIZE * 2);
        }
        if (shape.kind === "circle") expect(shape.cy - shape.r).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe("CEO_LOOK", () => {
  it("is the owner's look: a woman with long hair", () => {
    expect(CEO_LOOK.style).toBe("long");
  });
});
