import type { WorkState } from "@parks-and-recs/core";

/** How a character holds itself for a status. Angles are in radians; 0 is an arm hanging down. */
export interface Pose {
  /** Off shift: the character is not at the office, so its chair is empty. */
  readonly present: boolean;
  readonly seated: boolean;
  readonly leftArm: number;
  readonly rightArm: number;
  /** The small movement on top of the pose. Reduced motion turns it off and keeps the pose. */
  readonly motion: "typing" | "bobbing" | "waving" | "walking" | "playing" | "none";
  /** The pulsing orange ring: only for waiting for you, the most noticeable status. */
  readonly ring: boolean;
  readonly thoughtBubble: boolean;
  readonly parcel: boolean;
}

const FORWARD = -1.2;
const RAISED = -2.9;

/** One table for every status (Open/Closed), like the status words. */
export const POSES: Readonly<Record<WorkState, Pose>> = {
  calling_tool: {
    present: true,
    seated: true,
    leftArm: FORWARD,
    rightArm: FORWARD,
    motion: "typing",
    ring: false,
    thoughtBubble: false,
    parcel: false,
  },
  thinking: {
    present: true,
    seated: true,
    leftArm: 0,
    rightArm: -2.2,
    motion: "bobbing",
    ring: false,
    thoughtBubble: true,
    parcel: false,
  },
  blocked: {
    present: true,
    seated: true,
    leftArm: 0,
    rightArm: RAISED,
    motion: "waving",
    ring: true,
    thoughtBubble: false,
    parcel: false,
  },
  handoff: {
    present: true,
    seated: false,
    leftArm: FORWARD,
    rightArm: FORWARD,
    motion: "none",
    ring: false,
    thoughtBubble: false,
    parcel: true,
  },
  // At the desk, turned towards you with the answer: like done, but it stays until you have seen it.
  replied: {
    present: true,
    seated: true,
    leftArm: 0.2,
    rightArm: FORWARD,
    motion: "none",
    ring: false,
    thoughtBubble: false,
    parcel: false,
  },
  done: {
    present: true,
    seated: true,
    leftArm: 0.2,
    rightArm: 0.2,
    motion: "none",
    ring: false,
    thoughtBubble: false,
    parcel: false,
  },
  idle: {
    present: true,
    seated: true,
    leftArm: 0,
    rightArm: 0,
    motion: "none",
    ring: false,
    thoughtBubble: false,
    parcel: false,
  },
  clocked_out: {
    present: false,
    seated: false,
    leftArm: 0,
    rightArm: 0,
    motion: "none",
    ring: false,
    thoughtBubble: false,
    parcel: false,
  },
};

const still = {
  present: true,
  leftArm: 0,
  rightArm: 0,
  ring: false,
  thoughtBubble: false,
  parcel: false,
} as const;

/** Office life's poses, away from the desk. Free agents only, so no rings, bubbles or parcels. */
export const LIFE_POSES = {
  walking: { ...still, seated: false, motion: "walking" },
  sitting: { ...still, seated: true, motion: "none" },
  standing: { ...still, seated: false, motion: "none" },
  playing: { ...still, seated: false, rightArm: FORWARD, motion: "playing" },
} as const satisfies Readonly<Record<string, Pose>>;

/**
 * The extra movement at time `t` (seconds), as a small angle or offset. With reduced motion it is always 0,
 * so characters still change pose but never move on their own.
 */
export function motionAt(motion: Pose["motion"], t: number, reducedMotion: boolean): number {
  if (reducedMotion) return 0;
  switch (motion) {
    case "typing":
      return Math.sin(t * 18) * 0.12;
    case "bobbing":
      return Math.sin(t * 2) * 0.03;
    case "waving":
      return Math.sin(t * 6) * 0.35;
    case "walking":
      return Math.sin(t * 8) * 0.6;
    case "playing":
      return Math.sin(t * 5) * 0.5;
    case "none":
      return 0;
  }
}

/** The lantern's slowest and brightest glow (needs-you-alert): it never drops below this, so it never blinks. */
const BREATH_LOW = 0.75;
/** One slow breath every few seconds: calm, not urgent. */
const BREATH_SECONDS = 3.2;

/**
 * How bright the lantern over a waiting desk is at time `t` (seconds): slowly brighter and dimmer between 0.75
 * and 1, never off. With reduced motion it shines steadily at full brightness.
 */
export function breath(t: number, reducedMotion: boolean): number {
  if (reducedMotion) return 1;
  const wave = (1 - Math.cos((t / BREATH_SECONDS) * 2 * Math.PI)) / 2;
  return BREATH_LOW + (1 - BREATH_LOW) * wave;
}

/** Where the legs join the body when standing, in character units. */
export const HIP_HEIGHT = 0.62;

/**
 * How a seated character sits. The legs turn forward about the hip (a positive turn about x swings a hanging
 * leg towards −z, the way the face looks), slightly short of level so the feet hang a little, and the body
 * drops so the hips rest on a seat about half a unit high: the desk chairs, the café chairs and the sofa.
 */
export const SEATED = { legTurn: 1.25, drop: -0.12 } as const;
