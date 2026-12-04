import type { FullLook } from "./looks.ts";

/**
 * A face portrait for the avatars, drawn from the same look as the 3D character, so an agent's
 * picture in the panels matches them in the room. It is the 3D head seen from the front, flattened:
 * every size and position below comes from `scene/Character.tsx`, in the same units.
 *
 * Plain data, no React: the panels turn these shapes into SVG, and the tests check them directly.
 */
export type Shape =
  | {
      readonly kind: "rect";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly fill: string;
      readonly rx?: number;
    }
  | {
      readonly kind: "circle";
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
      readonly fill: string;
    }
  | { readonly kind: "line"; readonly d: string; readonly stroke: string; readonly width: number };

/** The picture is PORTRAIT_SIZE units square; the head's centre sits a little below the middle. */
export const PORTRAIT_SIZE = 40;
const SCALE = 40; // picture units per 3D unit
const CENTRE_X = PORTRAIT_SIZE / 2;
const CENTRE_Y = 22;

const DARK = "#1d2124";
const WHITE = "#ffffff";
const CHEEK = "#f08f8f";
const MOUTH = "#8a3a3a";
const HEADPHONES = "#e8541a";
const BEANIE = "#e2b75c";

/** A box from the 3D head (centre and size in 3D units, y up), as a rectangle in the picture (y down). */
function box(x: number, y: number, width: number, height: number, fill: string): Shape {
  return {
    kind: "rect",
    x: CENTRE_X + (x - width / 2) * SCALE,
    y: CENTRE_Y - (y + height / 2) * SCALE,
    width: width * SCALE,
    height: height * SCALE,
    fill,
  };
}

function ball(x: number, y: number, radius: number, fill: string): Shape {
  return { kind: "circle", cx: CENTRE_X + x * SCALE, cy: CENTRE_Y - y * SCALE, r: radius * SCALE, fill };
}

/** Hair that sits behind the head, so it is drawn first. */
function hairBehind({ hair, style }: FullLook): Shape[] {
  if (style === "afro") return [ball(0, 0.2, 0.33, hair)];
  if (style === "bun") return [ball(0, 0.4, 0.13, hair)];
  const long = style === "long";
  return [box(0, long ? -0.08 : 0.08, 0.5, long ? 0.62 : 0.3, hair)];
}

function face({ skin, hair }: FullLook): Shape[] {
  const eyes = [-0.1, 0.1].flatMap((sx) => [
    box(sx, 0.02, 0.08, 0.09, WHITE),
    box(sx, 0.01, 0.045, 0.06, DARK),
    box(sx, 0.1, 0.1, 0.025, hair),
    box(sx * 1.6, -0.07, 0.07, 0.04, CHEEK),
  ]);
  return [box(0, 0, 0.46, 0.46, skin), ...eyes, box(0, -0.12, 0.12, 0.03, MOUTH)];
}

/** Hair over the forehead and down the sides, drawn on top of the face. */
function hairInFront({ hair, style }: FullLook): Shape[] {
  if (style === "afro") return [];
  const top = box(0, 0.25, 0.5, 0.14, hair);
  if (style !== "long") return [top];
  return [top, box(-0.24, -0.05, 0.06, 0.5, hair), box(0.24, -0.05, 0.06, 0.5, hair)];
}

function accessory({ accessory: kind }: FullLook): Shape[] {
  switch (kind) {
    case "glasses":
      return [-0.1, 0.1].flatMap((sx) => [
        box(sx, 0.07, 0.14, 0.02, DARK),
        box(sx, -0.04, 0.14, 0.02, DARK),
        box(sx - 0.07, 0.015, 0.02, 0.11, DARK),
        box(sx + 0.07, 0.015, 0.02, 0.11, DARK),
      ]);
    case "headphones": {
      const r = 0.27 * SCALE;
      const y = CENTRE_Y - 0.08 * SCALE;
      return [
        {
          kind: "line",
          d: `M ${CENTRE_X - r} ${y} A ${r} ${r} 0 0 1 ${CENTRE_X + r} ${y}`,
          stroke: DARK,
          width: 1.2,
        },
        box(-0.27, 0, 0.07, 0.16, HEADPHONES),
        box(0.27, 0, 0.07, 0.16, HEADPHONES),
      ];
    }
    case "beanie":
      return [box(0, 0.3, 0.52, 0.2, BEANIE), ball(0, 0.44, 0.07, BEANIE)];
    case "none":
      return [];
  }
}

/** Shoulders in the shirt colour, peeking in at the bottom of the round picture. */
function shoulders({ shirt }: FullLook): Shape {
  return { kind: "rect", x: 6, y: 32, width: 28, height: 14, rx: 7, fill: shirt };
}

export function portraitShapes(look: FullLook): readonly Shape[] {
  return [...hairBehind(look), shoulders(look), ...face(look), ...hairInFront(look), ...accessory(look)];
}
