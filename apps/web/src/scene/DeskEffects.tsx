import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, type ReactNode } from "react";
import { DoubleSide, Mesh, type Group, type MeshBasicMaterial } from "three";
import { effectMotionAt, GLOW, type DeskEffect } from "../office-model/index.ts";

/** Effects are decoration: they never catch a click meant for the person or the desk. */
const noRaycast = () => undefined;

const SEARCH_BLUE = "#2f7de1";
const SPARK_YELLOW = "#ffc21a";
const TERMINAL_GREEN = "#3fd06a";
/** The dark screen while a command runs, drawn by the desk itself (see `Desk`'s `screen`). */
export const TERMINAL_SCREEN = "#1d2124";

/** An unlit, see-through shape: cheap, and it never casts or catches shadows. Flat ones lie on the floor. */
function Flat({
  children,
  colour,
  opacity,
  lying = true,
}: {
  children: ReactNode;
  colour: string;
  opacity: number;
  lying?: boolean;
}) {
  return (
    <mesh raycast={noRaycast} rotation-x={lying ? -Math.PI / 2 : 0}>
      {children}
      <meshBasicMaterial color={colour} transparent opacity={opacity} depthWrite={false} side={DoubleSide} />
    </mesh>
  );
}

/**
 * A small blue radar screen beside the monitor, always turned to face you (a billboard), so neither the person,
 * the screen nor a name tag hides it from any side: a ring, a centre dot and a slowly sweeping beam.
 */
function Radar({ reducedMotion }: { readonly reducedMotion: boolean }) {
  const beam = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (beam.current) beam.current.rotation.z = effectMotionAt("search", clock.elapsedTime, reducedMotion);
  });
  return (
    <Billboard position={[-0.62, 1.32, -0.9]}>
      <Flat colour="#ffffff" opacity={0.75} lying={false}>
        <circleGeometry args={[0.25, 28]} />
      </Flat>
      <Flat colour={SEARCH_BLUE} opacity={0.85} lying={false}>
        <ringGeometry args={[0.2, 0.25, 28]} />
      </Flat>
      <Flat colour={SEARCH_BLUE} opacity={0.95} lying={false}>
        <circleGeometry args={[0.04, 10]} />
      </Flat>
      <group ref={beam} position={[0, 0, 0.002]}>
        <Flat colour={SEARCH_BLUE} opacity={0.5} lying={false}>
          <circleGeometry args={[0.2, 12, 0, 0.7]} />
        </Flat>
      </group>
    </Billboard>
  );
}

const SPARKS = [0, 1, 2, 3, 4] as const;

/** Little yellow sparks rising from the keyboard past the screen, each a moment after the last. */
function Sparks({ reducedMotion }: { readonly reducedMotion: boolean }) {
  const sparks = useRef<Group>(null);
  useFrame(({ clock }) => {
    sparks.current?.children.forEach((spark, i) => {
      const rise = effectMotionAt("edit", clock.elapsedTime + i * 0.23, reducedMotion);
      spark.position.y = rise * 0.8;
      spark.rotation.set(rise * 3, rise * 2, 0);
      if (spark instanceof Mesh)
        (spark.material as MeshBasicMaterial).opacity = reducedMotion ? 1 : 1 - rise * 0.7;
    });
  });
  return (
    <group ref={sparks} position={[0, 0.9, -0.55]}>
      {SPARKS.map((i) => (
        <mesh key={i} raycast={noRaycast} position={[-0.5 + i * 0.25, 0, -0.25 + (i % 2) * 0.15]}>
          <boxGeometry args={[0.09, 0.09, 0.09]} />
          <meshBasicMaterial color={SPARK_YELLOW} transparent opacity={1} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

const TERMINAL_LINES: readonly (readonly [number, number])[] = [
  [0.1, 0.3],
  [0.02, 0.2],
  [-0.06, 0.36],
];

/** Green lines of text and a blinking cursor on the (dark) screen. */
function Terminal({ reducedMotion }: { readonly reducedMotion: boolean }) {
  const cursor = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (cursor.current)
      cursor.current.visible = effectMotionAt("run", clock.elapsedTime, reducedMotion) === 1;
  });
  const left = -0.29;
  return (
    <group position={[0, 1.12, -0.982]}>
      {TERMINAL_LINES.map(([y, width]) => (
        <mesh key={y} raycast={noRaycast} position={[left + width / 2, y, 0]}>
          <planeGeometry args={[width, 0.03]} />
          <meshBasicMaterial color={TERMINAL_GREEN} />
        </mesh>
      ))}
      <mesh ref={cursor} raycast={noRaycast} position={[left + 0.02, -0.14, 0]}>
        <planeGeometry args={[0.035, 0.05]} />
        <meshBasicMaterial color={TERMINAL_GREEN} />
      </mesh>
    </group>
  );
}

/** A soft teal glow under the chair while an answer waits for you, breathing slowly. */
function Glow({ reducedMotion }: { readonly reducedMotion: boolean }) {
  const glow = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (glow.current)
      (glow.current.material as MeshBasicMaterial).opacity = effectMotionAt(
        "glow",
        clock.elapsedTime,
        reducedMotion,
      );
  });
  return (
    <mesh ref={glow} raycast={noRaycast} rotation-x={-Math.PI / 2} position={[0, 0.07, 0.05]}>
      <circleGeometry args={[0.62, 32]} />
      <meshBasicMaterial
        color={GLOW.colour}
        transparent
        opacity={GLOW.opacity}
        depthWrite={false}
        side={DoubleSide}
      />
    </mesh>
  );
}

/**
 * The desk's effect, drawn in the desk's own frame (show-tool-effects). A lookup, so a new effect is one entry
 * (Open/Closed); the choice of effect is made in the office model, never here.
 */
const DRAW: Readonly<Record<DeskEffect, (reducedMotion: boolean) => ReactNode>> = {
  search: (r) => <Radar reducedMotion={r} />,
  edit: (r) => <Sparks reducedMotion={r} />,
  run: (r) => <Terminal reducedMotion={r} />,
  glow: (r) => <Glow reducedMotion={r} />,
  none: () => null,
};

export function DeskEffects({
  effect,
  reducedMotion,
}: {
  readonly effect: DeskEffect;
  readonly reducedMotion: boolean;
}) {
  // eslint-disable-next-line security/detect-object-injection -- effect is a typed DeskEffect, a fixed list
  return <>{DRAW[effect](reducedMotion)}</>;
}
