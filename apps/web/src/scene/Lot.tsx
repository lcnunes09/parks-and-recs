import { useMemo } from "react";
import { LUNCH_TABLE, seededRandom } from "../office-model/index.ts";
import { Ball, Box, Cone, Cylinder, usePaintedTexture } from "./parts.tsx";

/** A round, low-poly tree. */
export function Tree({ x, z, size }: { readonly x: number; readonly z: number; readonly size: number }) {
  return (
    <group position={[x, 0, z]} scale={size}>
      <Cylinder top={0.18} bottom={0.25} height={1.4} at={[0, 0.5, 0]} color="#7a5634" sides={6} />
      <Ball radius={1.1} at={[0, 1.9, 0]} color="#4f9a50" />
      <Ball radius={0.75} at={[0.5, 2.5, 0.2]} color="#62ad57" />
    </group>
  );
}

export function Bush({ x, z, size = 1 }: { readonly x: number; readonly z: number; readonly size?: number }) {
  return <Ball radius={0.45 * size} at={[x, 0.25 * size, z]} color="#5a9e4c" />;
}

function Flowers({
  x,
  z,
  count,
  seed,
}: {
  readonly x: number;
  readonly z: number;
  readonly count: number;
  readonly seed: number;
}) {
  const spots = useMemo(() => {
    const random = seededRandom(seed);
    return Array.from({ length: count }, () => ({
      dx: (random() - 0.5) * 4,
      dz: (random() - 0.5) * 3,
      color: ["#f2c94c", "#e8541a", "#f08fb0", "#ffffff"][Math.floor(random() * 4)] ?? "#ffffff",
    }));
  }, [count, seed]);
  return (
    <>
      {spots.map((s, i) => (
        <Ball key={i} radius={0.12} at={[x + s.dx, 0.05, z + s.dz]} color={s.color} detail={0} />
      ))}
    </>
  );
}

function Car({
  x,
  z,
  color,
  turn,
}: {
  readonly x: number;
  readonly z: number;
  readonly color: string;
  readonly turn: number;
}) {
  return (
    <group position={[x, 0, z]} rotation-y={turn}>
      <Box size={[2.6, 0.6, 1.3]} at={[0, 0.45, 0]} color={color} />
      <Box size={[1.5, 0.5, 1.2]} at={[-0.15, 0.98, 0]} color={color} />
      <Box size={[1.52, 0.36, 1.24]} at={[-0.15, 1.0, 0]} color="#bfe0ef" />
      {[
        [-0.8, 0.62],
        [0.8, 0.62],
        [-0.8, -0.62],
        [0.8, -0.62],
      ].map(([a, b]) => (
        <mesh key={`${String(a)},${String(b)}`} position={[a ?? 0, 0.28, b ?? 0]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.28, 0.28, 0.2, 12]} />
          <meshLambertMaterial color="#2b2e31" />
        </mesh>
      ))}
    </group>
  );
}

const PARK_TREES: readonly (readonly [number, number])[] = [
  [-18, -14],
  [-26, -12],
  [-30, 2],
  [-20, 9],
  [30, -13],
  [34, -5],
  [33, 7],
  [-8, -16],
  [6, -16.5],
  [16, -17],
  [-14, -17],
  [38, 12],
  [-28, 12],
  [0, -18],
  [26, -17],
];

/**
 * The lunch table in the park, east of the bench: a wooden top with a bench on each long side, where the
 * lunch seats in `spots.ts` sit. Its middle is `LUNCH_TABLE`, so the drawing and the seats cannot drift apart.
 */
function PicnicTable() {
  return (
    <group position={[LUNCH_TABLE.x, 0, LUNCH_TABLE.z]}>
      <Box size={[2.4, 0.1, 0.8]} at={[0, 0.75, 0]} color="#b97a45" />
      <Box size={[0.12, 0.7, 0.6]} at={[-1, 0.35, 0]} color="#8a5a32" />
      <Box size={[0.12, 0.7, 0.6]} at={[1, 0.35, 0]} color="#8a5a32" />
      {[-0.75, 0.75].map((z) => (
        <Box key={z} size={[2.4, 0.08, 0.32]} at={[0, 0.45, z]} color="#a2643a" />
      ))}
    </group>
  );
}

/**
 * The green lot around the building: grass, a street with parked cars, a hedge, and a lakeside park with
 * a pond, trees, benches and flowers. The owner asked for lots of green.
 */
export function Lot() {
  const road = usePaintedTexture(
    [256, 64],
    (g, w, h) => {
      g.fillStyle = "#8f969d";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#f4f1ea";
      for (let x = 8; x < w; x += 64) g.fillRect(x, h / 2 - 2, 32, 4);
    },
    [12, 1],
  );
  const sizes = useMemo(() => {
    const random = seededRandom(3);
    return PARK_TREES.map(() => 0.9 + random() * 0.6);
  }, []);

  return (
    <group>
      <Box size={[140, 0.2, 110]} at={[0, -0.3, 0]} color="#86bd62" shadow={false} />
      <Box size={[140, 0.12, 3]} at={[0, -0.14, 17]} color="#ddd7cb" shadow={false} />
      <Box
        size={[140, 0.1, 7]}
        at={[0, -0.18, 22]}
        color="#8f969d"
        shadow={false}
        {...(road ? { map: road } : {})}
      />
      <Car x={-14} z={20.7} color="#e2583e" turn={0} />
      <Car x={9} z={23.3} color="#4f8f5a" turn={Math.PI} />
      <Box size={[2.4, 0.04, 3.2]} at={[3, -0.1, 13.7]} color="#d8cfbf" shadow={false} />
      {Array.from({ length: 26 }, (_, i) => -22 + i * 2.2)
        .filter((x) => Math.abs(x - 3) > 2)
        .map((x) => (
          <Bush key={x} x={x} z={15.2} size={1.1} />
        ))}

      {/* Lakeside park */}
      <mesh position={[-24, -0.18, -4]} rotation-x={-Math.PI / 2} scale={[1.4, 0.8, 1]}>
        <circleGeometry args={[5, 28]} />
        <meshLambertMaterial color="#6fb7d9" />
      </mesh>
      <mesh position={[-24, -0.19, -4]} rotation-x={-Math.PI / 2} scale={[1.4, 0.8, 1]}>
        <ringGeometry args={[5, 5.6, 28]} />
        <meshLambertMaterial color="#d8cfbf" />
      </mesh>
      <Box size={[1.6, 0.12, 0.7]} at={[-22, 0, -4.5]} color="#f2f2f2" />
      {[
        [-19, 4],
        [30, -2],
      ].map(([x = 0, z = 0]) => (
        <group key={x} position={[x, 0, z]}>
          <Box size={[2.2, 0.12, 0.6]} at={[0, 0.5, 0]} color="#a2643a" />
          <Box size={[0.12, 0.5, 0.5]} at={[-0.9, 0.25, 0]} color="#4a4f55" />
          <Box size={[0.12, 0.5, 0.5]} at={[0.9, 0.25, 0]} color="#4a4f55" />
        </group>
      ))}
      <PicnicTable />
      {PARK_TREES.map(([x, z], i) => (
        <Tree key={`${String(x)},${String(z)}`} x={x} z={z} size={sizes.at(i) ?? 1} />
      ))}
      <Flowers x={-18} z={-1} count={14} seed={11} />
      <Flowers x={29} z={3} count={14} seed={12} />
      <Flowers x={-6} z={-14} count={10} seed={13} />
      <Flowers x={10} z={-14} count={10} seed={14} />
      <Cone radius={0.6} height={1.6} at={[-30, 0.6, -10]} color="#3f7a3f" />
    </group>
  );
}
