import type { Mood } from "@parks-and-recs/core";

/**
 * What a face looks like for each mood, as a few named shapes that `Character` knows how to draw. Kept apart
 * from the 3D code so the table is unit-tested and a new mood is one more row.
 */
export interface Face {
  /** open: round eyes; half: lids half down (tired); aside: pupils looking to one side (bored). */
  readonly eyes: "open" | "half" | "aside";
  /** level: resting; raised: worried; lowered: concentrating. */
  readonly brows: "level" | "raised" | "lowered";
  /** smile: gentle curve; grin: wide curve; flat: determined line; o: small round; wobble: unsure; small: a short line. */
  readonly mouth: "smile" | "grin" | "flat" | "o" | "wobble" | "small";
}

export const FACES: Readonly<Record<Mood, Face>> = {
  worried: { eyes: "open", brows: "raised", mouth: "wobble" },
  focused: { eyes: "open", brows: "lowered", mouth: "flat" },
  proud: { eyes: "open", brows: "raised", mouth: "grin" },
  tired: { eyes: "half", brows: "level", mouth: "small" },
  hungry: { eyes: "open", brows: "raised", mouth: "o" },
  bored: { eyes: "aside", brows: "level", mouth: "small" },
  happy: { eyes: "open", brows: "level", mouth: "smile" },
};

export function faceFor(mood: Mood): Face {
  // eslint-disable-next-line security/detect-object-injection -- mood is one of the fixed Moods
  return FACES[mood];
}

/** What a face piece is painted with; `Character` turns these into the look's colours. */
export type FacePaint = "white" | "pupil" | "brow" | "lid" | "mouth";

/** One box on the face, in the head's own frame (the face looks towards -z). */
export interface FacePart {
  readonly paint: FacePaint;
  readonly size: readonly [number, number];
  readonly x: number;
  readonly y: number;
  /** How far in front of the face it sits; pupils and lids sit in front of the eye whites. */
  readonly depth: number;
}

const FACE = 0.215;
const EYES = [-0.1, 0.1] as const;

const BROW_Y: Readonly<Record<Face["brows"], number>> = { level: 0.1, raised: 0.125, lowered: 0.08 };

/** Mouths as one to three short boxes; a curve is a middle box with the corners raised or lowered. */
const MOUTHS: Readonly<Record<Face["mouth"], readonly (readonly [number, number, number, number])[]>> = {
  // [width, height, x, y]
  smile: [
    [0.08, 0.03, 0, -0.13],
    [0.04, 0.03, -0.055, -0.11],
    [0.04, 0.03, 0.055, -0.11],
  ],
  grin: [
    [0.12, 0.045, 0, -0.135],
    [0.04, 0.035, -0.075, -0.11],
    [0.04, 0.035, 0.075, -0.11],
  ],
  flat: [[0.12, 0.03, 0, -0.12]],
  o: [[0.05, 0.05, 0, -0.13]],
  wobble: [
    [0.06, 0.03, 0, -0.115],
    [0.035, 0.03, -0.05, -0.13],
    [0.035, 0.03, 0.05, -0.13],
  ],
  small: [[0.06, 0.025, 0, -0.125]],
};

/** The boxes that make a face. Pure numbers, so each mood's face is unit-tested without 3D. */
export function faceParts(face: Face): FacePart[] {
  const parts: FacePart[] = [];
  const browY = BROW_Y[face.brows];
  for (const sx of EYES) {
    parts.push({ paint: "white", size: [0.08, 0.09], x: sx, y: 0.02, depth: FACE });
    const look = face.eyes === "aside" ? 0.02 : 0;
    parts.push({ paint: "pupil", size: [0.045, 0.06], x: sx + look, y: 0.01, depth: FACE + 0.009 });
    if (face.eyes === "half")
      parts.push({ paint: "lid", size: [0.09, 0.05], x: sx, y: 0.045, depth: FACE + 0.012 });
    parts.push({ paint: "brow", size: [0.1, 0.025], x: sx, y: browY, depth: FACE });
  }
  for (const [w, h, x, y] of MOUTHS[face.mouth])
    parts.push({ paint: "mouth", size: [w, h], x, y, depth: FACE });
  return parts;
}
