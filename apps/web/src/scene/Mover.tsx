import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef, type ReactNode } from "react";
import type { Group } from "three";
import { facingAlong, WALK_SPEED, type Point } from "../office-model/index.ts";

/** Further than this, a character is placed at once instead of walking (for example when the page opens). */
const JUMP = 6;
/** A touch faster than life's walking speed, so the drawing never falls behind the once-a-second ticks. */
const GLIDE_SPEED = WALK_SPEED * 1.2;
const FLOOR = 0.16;

export interface MoverProps {
  /** Where life says this person (or pet) is now. */
  readonly at: Point;
  /** Which way to face; undefined means the way they are walking. */
  readonly facing: number | undefined;
  /** Reduced motion: jump to `at` instead of gliding. */
  readonly snap: boolean;
  readonly onClick?: () => void;
  readonly children: ReactNode;
}

/**
 * Glides its children towards `at` at walking speed, turned the way they go. Life moves people once a second;
 * this fills in the frames between so the walk looks smooth. With reduced motion it jumps instead, and the
 * canvas only draws when something changed.
 */
export function Mover({ at, facing, snap, onClick, children }: MoverProps) {
  const group = useRef<Group>(null);
  const placed = useRef(false);
  const turn = useRef(facing ?? 0);
  const invalidate = useThree((state) => state.invalidate);

  const place = (g: Group) => {
    g.position.set(at.x, FLOOR, at.z);
    if (facing !== undefined) turn.current = facing;
    g.rotation.y = turn.current;
    placed.current = true;
  };

  useEffect(() => {
    if (!group.current || (placed.current && !snap)) return;
    place(group.current);
    invalidate();
  });

  useFrame((_, delta) => {
    const g = group.current;
    if (!g || snap) return;
    const from = { x: g.position.x, z: g.position.z };
    const distance = Math.hypot(at.x - from.x, at.z - from.z);
    if (!placed.current || distance > JUMP) {
      place(g);
      return;
    }
    const step = Math.min(distance, GLIDE_SPEED * delta);
    if (step > 0) {
      g.position.x += ((at.x - from.x) / distance) * step;
      g.position.z += ((at.z - from.z) / distance) * step;
    }
    const along = facingAlong(from, at);
    turn.current = facing ?? along ?? turn.current;
    g.rotation.y = turn.current;
  });

  return (
    <group
      ref={group}
      {...(onClick && {
        onClick: (event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          onClick();
        },
      })}
    >
      {children}
    </group>
  );
}
