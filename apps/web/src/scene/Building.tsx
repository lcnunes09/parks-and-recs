import { Html } from "@react-three/drei";
import {
  CLOUD_DESKS,
  PLANTERS,
  PLANTS,
  ROOM,
  WING_WIDTH,
  seededRandom,
  wingPlants,
} from "../office-model/index.ts";
import { Ball, Box, Cone, Cylinder, usePaintedTexture } from "./parts.tsx";

const { width: W, depth: D } = ROOM;

/** A named area of the room: a coloured rug with its name on it. Same layout as the reviewed prototype. */
interface Area {
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly edge: string;
  readonly middle: string;
}

export const AREAS: readonly Area[] = [
  { name: "Planning", x: -9, z: -4, w: 7, d: 6, edge: "#d98a6a", middle: "#f3d7c8" },
  { name: "Build", x: -9, z: 5, w: 7, d: 6, edge: "#7fa7d6", middle: "#dbe7f5" },
  { name: "Ship", x: -0.6, z: 5.2, w: 6, d: 5.2, edge: "#8fbf8f", middle: "#dcefd8" },
  { name: "Hot desks", x: -0.6, z: -2.6, w: 6, d: 3.8, edge: "#e2b75c", middle: "#f7ead0" },
  { name: "Your office", x: 9.8, z: 5.6, w: 7, d: 6, edge: "#b79a6a", middle: "#efe3c8" },
  { name: "Café", x: 0, z: -7.6, w: 8, d: 4, edge: "#c8b49a", middle: "#efe6d8" },
  { name: "Game corner", x: 9.8, z: -7.8, w: 7.4, d: 5, edge: "#9d8ac9", middle: "#e6e0f4" },
  { name: "New hires", x: 9.8, z: -1.4, w: 7, d: 5, edge: "#86b8b0", middle: "#dcefeb" },
];

function Rug({ area }: { readonly area: Area }) {
  const texture = usePaintedTexture([128, 128], (g, w, h) => {
    g.fillStyle = area.edge;
    g.fillRect(0, 0, w, h);
    g.fillStyle = area.middle;
    g.fillRect(10, 10, w - 20, h - 20);
    g.strokeStyle = area.edge;
    g.lineWidth = 2;
    for (let y = 24; y < h - 14; y += 22) {
      for (let x = 24; x < w - 14; x += 22) {
        g.beginPath();
        g.arc(x, y, 4, 0, 7);
        g.stroke();
      }
    }
  });
  return (
    <group>
      <Box
        size={[area.w, 0.03, area.d]}
        at={[area.x, 0.18, area.z]}
        color={area.middle}
        shadow={false}
        {...(texture ? { map: texture } : {})}
      />
      {/* HTML label: crisp text, read by screen readers, and React escapes it. */}
      <Html
        position={[area.x - area.w / 2 + 0.9, 0.2, area.z + area.d / 2 - 0.3]}
        className="area-label"
        zIndexRange={[10, 0]}
      >
        {area.name}
      </Html>
    </group>
  );
}

function useFloorTexture(repeatX: number) {
  return usePaintedTexture(
    [256, 256],
    (g, w, h) => {
      for (let y = 0; y < 8; y += 1) {
        for (let x = 0; x < 8; x += 1) {
          g.fillStyle = (x + y) % 2 ? "#ecd8b9" : "#e4cda9";
          g.fillRect(x * 32, y * 32, 32, 32);
        }
      }
      g.strokeStyle = "#d9c19b";
      for (let i = 0; i <= 8; i += 1) {
        g.beginPath();
        g.moveTo(i * 32, 0);
        g.lineTo(i * 32, h);
        g.moveTo(0, i * 32);
        g.lineTo(w, i * 32);
        g.stroke();
      }
    },
    [repeatX, 5.5],
  );
}

function useLeafTexture() {
  return usePaintedTexture([256, 64], (g, w, h) => {
    g.fillStyle = "#3f7a3f";
    g.fillRect(0, 0, w, h);
    const random = seededRandom(5);
    const greens = ["#4f8f45", "#5fa652", "#2f6532", "#77b862", "#8bc46e"];
    for (let i = 0; i < 800; i += 1) {
      g.fillStyle = greens[i % greens.length] ?? "#4f8f45";
      g.beginPath();
      g.arc(random() * w, random() * h, 2 + random() * 3, 0, 7);
      g.fill();
    }
  });
}

/** A see-through wall with thin posts, so you can look into every area. */
function GlassWall({
  length,
  x,
  z,
  turn = 0,
  height = 1.1,
}: {
  readonly length: number;
  readonly x: number;
  readonly z: number;
  readonly turn?: number;
  readonly height?: number;
}) {
  const posts = Math.round(length / 2);
  return (
    <group position={[x, 0, z]} rotation-y={turn}>
      <mesh position={[0, height / 2 + 0.16, 0]}>
        <boxGeometry args={[length, height, 0.05]} />
        <meshLambertMaterial color="#d8eef5" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {Array.from({ length: posts + 1 }, (_, i) => (
        <Box
          key={i}
          size={[0.07, height, 0.07]}
          at={[-length / 2 + (i * length) / posts, height / 2 + 0.16, 0]}
          color="#c9ced2"
        />
      ))}
      <Box size={[length, 0.06, 0.08]} at={[0, height + 0.16, 0]} color="#c9ced2" />
    </group>
  );
}

export function Plant({
  x,
  z,
  size = 1.1,
}: {
  readonly x: number;
  readonly z: number;
  readonly size?: number;
}) {
  return (
    <group position={[x, 0, z]} scale={size}>
      <Cylinder top={0.32} bottom={0.26} height={0.55} at={[0, 0.43, 0]} color="#c9785a" />
      <Cone radius={0.5} height={1.4} at={[0, 1.35, 0]} color="#4f8a46" />
      <Cone radius={0.35} height={1} at={[0.18, 1.75, 0.1]} color="#62a356" />
    </group>
  );
}

function Planter({
  x,
  z,
  length,
  turn = 0,
}: {
  readonly x: number;
  readonly z: number;
  readonly length: number;
  readonly turn?: number;
}) {
  return (
    <group position={[x, 0.16, z]} rotation-y={turn}>
      <Box size={[length, 0.45, 0.55]} at={[0, 0.22, 0]} color="#c9b49a" />
      {Array.from({ length: Math.floor(length / 0.6) }, (_, i) => (
        <Ball key={i} radius={0.38} at={[-length / 2 + 0.3 + i * 0.6, 0.5, 0]} color="#5a9e4c" />
      ))}
    </group>
  );
}

function Cafe() {
  return (
    <group>
      <Box size={[7, 1.05, 1]} at={[0, 0.68, -9.7]} color="#6e5039" />
      <Box size={[7.2, 0.08, 1.1]} at={[0, 1.24, -9.7]} color="#f4efe6" />
      <Cylinder top={0.25} bottom={0.25} height={0.5} at={[-2.6, 1.53, -9.8]} color="#2d3136" />
      <Box size={[1, 2, 0.8]} at={[4.5, 1.16, -10.4]} color="#e8ecef" />
      <Box size={[2.4, 0.7, 0.06]} at={[0, 2.5, -10.75]} color="#23272b" />
      {[-2.5, 2.5].map((x) => (
        <group key={x}>
          <Cylinder top={0.6} bottom={0.6} height={0.05} at={[x, 0.95, -6.2]} color="#f6f2ea" />
          <Cylinder top={0.05} bottom={0.05} height={0.8} at={[x, 0.55, -6.2]} color="#555555" />
          <Box size={[0.45, 0.08, 0.45]} at={[x + 0.95, 0.55, -6.2]} color="#d8a24a" />
          <Box size={[0.45, 0.08, 0.45]} at={[x - 0.95, 0.55, -6.2]} color="#d8a24a" />
        </group>
      ))}
    </group>
  );
}

/** The game corner. The ping-pong ball stays still for now: it only moves when two people play (a later step). */
function GameCorner() {
  return (
    <group>
      <group position={[9.5, 0.16, -6.5]}>
        <Box size={[3.2, 0.1, 1.8]} at={[0, 0.75, 0]} color="#2f8a55" />
        <Box size={[0.04, 0.18, 1.8]} at={[0, 0.89, 0]} color="#f4f4f4" />
        {[
          [-1.4, -0.7],
          [1.4, -0.7],
          [-1.4, 0.7],
          [1.4, 0.7],
        ].map(([a = 0, b = 0]) => (
          <Box
            key={`${String(a)},${String(b)}`}
            size={[0.08, 0.72, 0.08]}
            at={[a, 0.38, b]}
            color="#444444"
          />
        ))}
      </group>
      <Box size={[1, 1.9, 0.9]} at={[13.1, 1.1, -10.2]} color="#3a2f6b" />
      <Box size={[0.9, 0.15, 0.4]} at={[13.1, 1.0, -9.6]} color="#e8541a" />
      <Box size={[3, 1.7, 0.08]} at={[8.5, 1.7, -10.75]} color="#1d2124" />
      <Ball radius={0.55} at={[7.4, 0.45, -8.8]} color="#e8541a" />
      <Ball radius={0.55} at={[9.6, 0.45, -8.8]} color="#3f7cc4" />
    </group>
  );
}

function Lounge() {
  return (
    <group>
      {/* The seat's top is at 0.5, where a seated character's hips are (SEATED in poses.ts). */}
      <Box size={[3, 0.4, 1.1]} at={[-11.6, 0.3, -1]} color="#2f5f4a" />
      <Box size={[0.3, 0.75, 3]} at={[-12.95, 0.55, -1]} color="#2f5f4a" />
      <Box size={[3, 0.7, 0.3]} at={[-11.6, 0.75, -1.5]} color="#2f5f4a" />
      <Box size={[1.4, 0.35, 0.8]} at={[-11.6, 0.33, 0.6]} color="#c9a27a" />
    </group>
  );
}

/** Your corner office: a big desk, a chair and a window seat. */
function CeoOffice() {
  return (
    <group>
      <GlassWall length={7} x={9.8} z={2.55} height={1.3} />
      <GlassWall length={6} x={6.25} z={5.6} turn={Math.PI / 2} height={1.3} />
      <group position={[10.6, 0.16, 6.4]} rotation-y={Math.PI}>
        <Box size={[2.2, 0.08, 0.95]} at={[0, 0.78, 0]} color="#8a6a4a" />
        <Box size={[0.07, 0.76, 0.85]} at={[-1.02, 0.38, 0]} color="#6e5039" />
        <Box size={[0.07, 0.76, 0.85]} at={[1.02, 0.38, 0]} color="#6e5039" />
        <Box size={[0.75, 0.48, 0.05]} at={[0, 1.12, -0.3]} color="#2a2e33" />
      </group>
      <Plant x={12.6} z={8} />
    </group>
  );
}

const PATIO_LEFT = Math.min(...CLOUD_DESKS.map((d) => d.x)) - 1;
const PATIO_RIGHT = Math.max(...CLOUD_DESKS.map((d) => d.x)) + 1;
const PATIO: Area = {
  name: "Cloud crew",
  x: (PATIO_LEFT + PATIO_RIGHT) / 2,
  z: 13.8,
  w: PATIO_RIGHT - PATIO_LEFT,
  d: 1.9,
  edge: "#8fb8de",
  middle: "#e3f0fb",
};

/** A puffy cloud: white balls, so the Cloud crew patio reads as "in the cloud" from across the room. */
const PUFFS: readonly (readonly [number, number, number, number])[] = [
  [-1.4, 0, 0, 0.7],
  [-0.5, 0.25, 0.1, 0.95],
  [0.6, 0.15, -0.1, 0.85],
  [1.5, -0.05, 0, 0.6],
];

/**
 * The Cloud crew patio in front of the office: a low wooden deck with its rug and six desks (drawn with the
 * agents), under a little cloud. It sits between the path round the building and the hedge.
 */
function CloudPatio() {
  return (
    <group>
      <Box size={[PATIO.w + 0.4, 0.4, PATIO.d + 0.2]} at={[PATIO.x, -0.04, PATIO.z]} color="#c9a77c" />
      <Rug area={PATIO} />
      <group position={[PATIO.x, 4.4, PATIO.z]}>
        {PUFFS.map(([x, y, z, r]) => (
          <Ball key={x} radius={r} at={[x, y, z]} color="#ffffff" />
        ))}
      </group>
    </group>
  );
}

/** The main room: floor, walls, green wall, bookshelf, café, game corner, lounge, plants and the areas. */
export function Building({ wings }: { readonly wings: number }) {
  const floor = useFloorTexture(7);
  const leaves = useLeafTexture();
  const leafMap = leaves ? { map: leaves } : {};
  return (
    <group>
      <Box size={[W + 0.6, 0.3, D + 0.6]} at={[0, -0.05, 0]} color="#e9e2d2" />
      <Box
        size={[W, 0.06, D]}
        at={[0, 0.13, 0]}
        color="#e4cda9"
        shadow={false}
        {...(floor ? { map: floor } : {})}
      />
      <Box size={[W, 3.2, 0.3]} at={[0, 1.6, -D / 2]} color="#f1ece2" />
      <Box size={[0.3, 3.2, D]} at={[-W / 2, 1.6, 0]} color="#f1ece2" />
      <GlassWall length={12.5} x={-7.75} z={D / 2} />
      <GlassWall length={10} x={9} z={D / 2} />
      {wings === 0 && <GlassWall length={D} x={W / 2} z={0} turn={Math.PI / 2} />}
      <Box size={[0.15, 2.4, 0.15]} at={[1.6, 1.3, D / 2]} color="#9aa0a6" />
      <Box size={[0.15, 2.4, 0.15]} at={[4.4, 1.3, D / 2]} color="#9aa0a6" />
      <Box size={[2.95, 0.15, 0.15]} at={[3, 2.5, D / 2]} color="#9aa0a6" />
      <Box size={[12, 2.9, 0.12]} at={[0, 1.6, -D / 2 + 0.22]} color="#3f7a3f" {...leafMap} />
      <Box size={[0.12, 2.9, 8]} at={[-W / 2 + 0.22, 1.6, 4.5]} color="#3f7a3f" {...leafMap} />
      <Box size={[6, 2.4, 0.5]} at={[-10.5, 1.36, -10.55]} color="#6e5039" />
      <Cafe />
      <GameCorner />
      <Lounge />
      <CeoOffice />
      {PLANTS.map(({ x, z }) => (
        <Plant key={`${String(x)},${String(z)}`} x={x} z={z} />
      ))}
      {PLANTERS.map(({ x, z, length, across }) => (
        <Planter
          key={`${String(x)},${String(z)}`}
          x={x}
          z={z}
          length={length}
          turn={across ? Math.PI / 2 : 0}
        />
      ))}
      {AREAS.map((area) => (
        <Rug key={area.name} area={area} />
      ))}
      <CloudPatio />
      {Array.from({ length: wings }, (_, i) => (
        <Wing key={i} index={i + 1} last={i === wings - 1} />
      ))}
    </group>
  );
}

/** One more block of the office, opened when the new-hires area is full. */
function Wing({ index, last }: { readonly index: number; readonly last: boolean }) {
  const floor = useFloorTexture(3);
  const leaves = useLeafTexture();
  const cx = W / 2 + (index - 0.5) * WING_WIDTH;
  const area: Area = {
    name: index === 1 ? "New wing" : `Wing ${String(index)}`,
    x: cx - 0.8,
    z: -0.8,
    w: 8.6,
    d: 13,
    edge: "#c99bb0",
    middle: "#f3e3ea",
  };
  const trees = wingPlants(index);
  return (
    <group>
      <Box size={[WING_WIDTH + 0.6, 0.3, D + 0.6]} at={[cx, -0.05, 0]} color="#e9e2d2" />
      <Box
        size={[WING_WIDTH, 0.06, D]}
        at={[cx, 0.13, 0]}
        color="#e4cda9"
        shadow={false}
        {...(floor ? { map: floor } : {})}
      />
      <Box size={[WING_WIDTH, 3.2, 0.3]} at={[cx, 1.6, -D / 2]} color="#f1ece2" />
      <Box
        size={[10, 2.9, 0.12]}
        at={[cx, 1.6, -D / 2 + 0.22]}
        color="#3f7a3f"
        {...(leaves ? { map: leaves } : {})}
      />
      <GlassWall length={WING_WIDTH} x={cx} z={D / 2} />
      {last && <GlassWall length={D} x={cx + WING_WIDTH / 2} z={0} turn={Math.PI / 2} />}
      <Rug area={area} />
      {trees.map(({ x, z }) => (
        <Plant key={`${String(x)},${String(z)}`} x={x} z={z} />
      ))}
    </group>
  );
}
