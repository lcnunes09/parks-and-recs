import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh, MeshBasicMaterial } from "three";
import {
  faceFor,
  faceParts,
  HIP_HEIGHT,
  motionAt,
  SEATED,
  type FacePaint,
  type FullLook,
  type Mood,
  type Pose,
} from "../office-model/index.ts";
import { Ball, Box } from "./parts.tsx";

/** The face, hair and accessory, in the head's own frame (the face looks towards -z). */
function Head({ look, mood }: { readonly look: FullLook; readonly mood: Mood }) {
  const { skin, hair, style, accessory } = look;
  const paint: Readonly<Record<FacePaint, string>> = {
    white: "#ffffff",
    pupil: "#1d2124",
    brow: hair,
    lid: skin,
    mouth: "#8a3a3a",
  };
  return (
    <group>
      <Box size={[0.46, 0.46, 0.42]} at={[0, 0, 0]} color={skin} />
      {faceParts(faceFor(mood)).map((part, i) => (
        <Box
          key={i}
          size={[part.size[0], part.size[1], 0.02]}
          at={[part.x, part.y, -part.depth]}
          color={paint[part.paint]}
        />
      ))}
      {[-0.16, 0.16].map((sx) => (
        <Box key={sx} size={[0.07, 0.04, 0.02]} at={[sx, -0.07, -0.214]} color="#f08f8f" />
      ))}
      {style === "afro" ? (
        <Ball radius={0.33} at={[0, 0.2, 0.04]} color={hair} />
      ) : (
        <>
          <Box size={[0.5, 0.14, 0.46]} at={[0, 0.25, 0.02]} color={hair} />
          <Box
            size={[0.5, style === "long" ? 0.62 : 0.3, 0.1]}
            at={[0, style === "long" ? -0.08 : 0.08, 0.2]}
            color={hair}
          />
          {style === "long" &&
            [-0.24, 0.24].map((sx) => (
              <Box key={sx} size={[0.06, 0.5, 0.3]} at={[sx, -0.05, 0.06]} color={hair} />
            ))}
        </>
      )}
      {style === "bun" && <Ball radius={0.13} at={[0, 0.4, 0.12]} color={hair} />}
      {style === "pony" && <Box size={[0.12, 0.4, 0.12]} at={[0, 0, 0.28]} color={hair} />}
      {accessory === "glasses" &&
        [-0.1, 0.1].map((sx) => (
          <group key={sx}>
            <Box size={[0.14, 0.02, 0.02]} at={[sx, 0.07, -0.23]} color="#1d2124" />
            <Box size={[0.14, 0.02, 0.02]} at={[sx, -0.04, -0.23]} color="#1d2124" />
            <Box size={[0.02, 0.11, 0.02]} at={[sx - 0.07, 0.015, -0.23]} color="#1d2124" />
            <Box size={[0.02, 0.11, 0.02]} at={[sx + 0.07, 0.015, -0.23]} color="#1d2124" />
          </group>
        ))}
      {accessory === "headphones" && (
        <>
          <mesh position={[0, 0.08, 0]}>
            <torusGeometry args={[0.27, 0.03, 6, 16, Math.PI]} />
            <meshLambertMaterial color="#1d2124" />
          </mesh>
          <Box size={[0.07, 0.16, 0.14]} at={[-0.27, 0, 0]} color="#e8541a" />
          <Box size={[0.07, 0.16, 0.14]} at={[0.27, 0, 0]} color="#e8541a" />
        </>
      )}
      {accessory === "beanie" && (
        <>
          <Box size={[0.52, 0.2, 0.48]} at={[0, 0.3, 0.02]} color="#e2b75c" />
          <Ball radius={0.07} at={[0, 0.44, 0.02]} color="#e2b75c" />
        </>
      )}
    </group>
  );
}

export interface CharacterProps {
  readonly look: FullLook;
  readonly pose: Pose;
  readonly reducedMotion: boolean;
  readonly pants?: string;
  /** Different start times keep everyone from moving in step. */
  readonly phase?: number;
  /** How the person feels, shown on the face; a gentle smile when left out. */
  readonly mood?: Mood;
  /** Turns only the head, in radians (to glance at something while the body stays put). */
  readonly headTurn?: number;
}

/**
 * A low-poly person: box head with a face, torso, arms and legs on pivots. The pose comes from the status
 * table; only the small movement on top of it is animated, and reduced motion switches that off.
 */
export function Character({
  look,
  pose,
  reducedMotion,
  pants = "#38414b",
  phase = 0,
  mood = "happy",
  headTurn = 0,
}: CharacterProps) {
  const body = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase;
    const move = motionAt(pose.motion, t, reducedMotion);
    // Typing and walking move the arms in turn; walking swings the legs the other way; playing swings the bat.
    const swing = pose.motion === "typing" || pose.motion === "walking" ? move : 0;
    if (leftArm.current) leftArm.current.rotation.x = pose.leftArm + swing;
    if (rightArm.current) {
      rightArm.current.rotation.x = pose.rightArm - swing + (pose.motion === "playing" ? move : 0);
      rightArm.current.rotation.z = pose.motion === "waving" ? move : 0;
    }
    const stride = pose.motion === "walking" ? move : 0;
    const legTurn = pose.seated ? SEATED.legTurn : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = legTurn - stride;
    if (rightLeg.current) rightLeg.current.rotation.x = legTurn + stride;
    if (body.current)
      body.current.position.y = (pose.seated ? SEATED.drop : 0) + (pose.motion === "bobbing" ? move : 0);
    if (ring.current) {
      const material = ring.current.material as MeshBasicMaterial;
      material.opacity = reducedMotion ? 0.7 : 0.45 + Math.abs(Math.sin(t * 3)) * 0.4;
    }
  });

  if (!pose.present) return null;
  const legTurn = pose.seated ? SEATED.legTurn : 0;
  return (
    <group ref={body}>
      {[
        { ref: leftLeg, sx: -0.12 },
        { ref: rightLeg, sx: 0.12 },
      ].map(({ ref, sx }) => (
        <group key={sx} ref={ref} position={[sx, HIP_HEIGHT, 0]} rotation-x={legTurn}>
          <Box size={[0.17, 0.58, 0.18]} at={[0, -0.29, 0]} color={pants} />
          <Box size={[0.18, 0.08, 0.24]} at={[0, -0.56, -0.03]} color="#2a2a2a" />
        </group>
      ))}
      <Box size={[0.5, 0.58, 0.3]} at={[0, 0.92, 0]} color={look.shirt} />
      <group position={[0, 1.44, 0]} rotation-y={headTurn}>
        <Head look={look} mood={mood} />
      </group>
      {[
        { ref: leftArm, sx: -0.33 },
        { ref: rightArm, sx: 0.33 },
      ].map(({ ref, sx }) => (
        <group key={sx} ref={ref} position={[sx, 1.16, 0]}>
          <Box size={[0.14, 0.5, 0.16]} at={[0, -0.22, 0]} color={look.shirt} />
          <Box size={[0.13, 0.1, 0.14]} at={[0, -0.5, 0]} color={look.skin} />
        </group>
      ))}
      {pose.thoughtBubble &&
        [
          [0.35, 2.0, 0.06],
          [0.48, 2.17, 0.09],
          [0.65, 2.4, 0.16],
        ].map(([x = 0, y = 0, r = 0]) => <Ball key={r} radius={r} at={[x, y, 0]} color="#ffffff" />)}
      {pose.parcel && <Box size={[0.26, 0.2, 0.26]} at={[0, 1.0, -0.4]} color="#c99a5b" />}
      {pose.ring && (
        <mesh ref={ring} position={[0, 0.35, 0]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.75, 0.92, 32]} />
          <meshBasicMaterial color="#e8541a" transparent opacity={0.7} side={2} />
        </mesh>
      )}
    </group>
  );
}
