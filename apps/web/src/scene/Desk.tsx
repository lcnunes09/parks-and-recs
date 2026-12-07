import type { ReactElement } from "react";
import type { Light } from "../office-model/index.ts";
import { TERMINAL_SCREEN } from "./DeskEffects.tsx";
import { Lantern } from "./Lantern.tsx";
import { Ball, Box, Cone, Cylinder } from "./parts.tsx";

const TOP = 0.86;
type ItemDrawing = (x: number, z: number) => ReactElement;

/**
 * How each desk item looks. A lookup table instead of if/else (Open/Closed): a new item is one new entry
 * here plus its name in core's `DESK_ITEMS`. Names the table does not know are simply not drawn.
 */
const ITEMS: ReadonlyMap<string, ItemDrawing> = new Map<string, ItemDrawing>([
  ["mug", (x, z) => <Cylinder top={0.07} bottom={0.07} height={0.14} at={[x, TOP, z]} color="#e2583e" />],
  [
    "plant",
    (x, z) => (
      <>
        <Cylinder top={0.09} bottom={0.07} height={0.12} at={[x, TOP, z]} color="#c9785a" />
        <Ball radius={0.13} at={[x, TOP + 0.14, z]} color="#4f9a50" />
      </>
    ),
  ],
  [
    "cactus",
    (x, z) => (
      <>
        <Cylinder top={0.08} bottom={0.07} height={0.1} at={[x, TOP, z]} color="#e9e2d2" />
        <Cylinder top={0.05} bottom={0.05} height={0.24} at={[x, TOP + 0.16, z]} color="#5b9a5a" sides={6} />
        <Box size={[0.12, 0.04, 0.04]} at={[x + 0.06, TOP + 0.18, z]} color="#5b9a5a" />
      </>
    ),
  ],
  [
    "photo",
    (x, z) => (
      <>
        <Box size={[0.2, 0.16, 0.03]} at={[x, TOP + 0.04, z]} color="#5a4632" />
        <Box size={[0.15, 0.11, 0.01]} at={[x, TOP + 0.04, z + 0.02]} color="#f2c3a0" />
      </>
    ),
  ],
  [
    "frame",
    (x, z) => (
      <>
        <Box size={[0.2, 0.16, 0.03]} at={[x, TOP + 0.04, z]} color="#5a4632" />
        <Box size={[0.15, 0.11, 0.01]} at={[x, TOP + 0.04, z + 0.02]} color="#89c2e6" />
      </>
    ),
  ],
  [
    "books",
    (x, z) => (
      <>
        {["#c4573f", "#3f7cc4", "#e2b75c"].map((c, i) => (
          <Box key={c} size={[0.26, 0.05, 0.18]} at={[x, TOP - 0.02 + i * 0.05, z]} color={c} />
        ))}
      </>
    ),
  ],
  [
    "lamp",
    (x, z) => (
      <>
        <Cylinder top={0.08} bottom={0.08} height={0.03} at={[x, TOP - 0.04, z]} color="#333333" />
        <Cylinder
          top={0.015}
          bottom={0.015}
          height={0.32}
          at={[x, TOP + 0.12, z]}
          color="#333333"
          sides={6}
        />
        <Cone radius={0.11} height={0.12} at={[x, TOP + 0.3, z]} color="#f2c94c" sides={10} />
      </>
    ),
  ],
  [
    "figure",
    (x, z) => (
      <>
        <Box size={[0.08, 0.12, 0.06]} at={[x, TOP, z]} color="#8a62b8" />
        <Ball radius={0.05} at={[x, TOP + 0.1, z]} color="#f1c9a5" />
      </>
    ),
  ],
  [
    "palette",
    (x, z) => (
      <>
        <Cylinder top={0.12} bottom={0.12} height={0.02} at={[x, TOP - 0.04, z]} color="#e9d8b8" sides={12} />
        {["#e8541a", "#3f7cc4", "#f2c94c"].map((c, i) => (
          <Ball key={c} radius={0.025} at={[x - 0.05 + i * 0.05, TOP - 0.02, z]} color={c} detail={0} />
        ))}
      </>
    ),
  ],
  [
    "flag",
    (x, z) => (
      <>
        <Cylinder top={0.01} bottom={0.01} height={0.3} at={[x, TOP + 0.08, z]} color="#666666" sides={6} />
        <Box size={[0.14, 0.09, 0.01]} at={[x + 0.07, TOP + 0.18, z]} color="#2fae5b" />
      </>
    ),
  ],
]);

/** Where up to three items sit on the desk: left, right, and front left. */
const SPOTS: readonly (readonly [number, number])[] = [
  [-0.58, -0.95],
  [0.58, -0.8],
  [-0.4, -0.45],
];

const DIM = "#4a4f55";
const LAMPS: ReadonlyMap<Light, { amber: string; green: string }> = new Map([
  ["green", { amber: DIM, green: "#35d07f" }],
  ["amber", { amber: "#ffb02e", green: DIM }],
  ["dark", { amber: DIM, green: DIM }],
]);

/**
 * The desk's traffic light, on the back right corner: green while the agent works, amber while it waits for
 * you, both dark otherwise. The colour comes from `lightFor`, so it changes with the status, never on its own.
 */
function TrafficLight({ light }: { readonly light: Light }) {
  const lamps = LAMPS.get(light) ?? { amber: DIM, green: DIM };
  return (
    <group position={[0.62, 0, -1.08]}>
      <Box size={[0.1, 0.24, 0.07]} at={[0, 0.96, 0]} color="#22262a" />
      <Ball radius={0.034} at={[0, 1.01, 0.035]} color={lamps.amber} detail={0} />
      <Ball radius={0.034} at={[0, 0.92, 0.035]} color={lamps.green} detail={0} />
    </group>
  );
}

/** A padlock on top of the screen while the agent is stopped at a gate, waiting for your OK. */
function Padlock() {
  return (
    <group position={[0, 1.5, -1.02]}>
      <Box size={[0.18, 0.14, 0.07]} at={[0, 0, 0]} color="#e2b33c" />
      <mesh position={[0, 0.07, 0]}>
        <torusGeometry args={[0.055, 0.017, 6, 12, Math.PI]} />
        <meshLambertMaterial color="#8a8f96" />
      </mesh>
    </group>
  );
}

export interface DeskProps {
  readonly items: readonly string[];
  /** The traffic light (harness in the office); left out, the desk has none. */
  readonly light?: Light;
  /** True while the agent waits at a gate: a padlock sits on the screen. */
  readonly locked?: boolean;
  /** "terminal" while the agent runs a command: the screen turns dark for the terminal effect (show-tool-effects). */
  readonly screen?: "normal" | "terminal";
  /** The lantern over the desk while its agent waits for you (needs-you-alert). */
  readonly lantern?: boolean;
  /** Reduced motion: the lantern shines steadily. */
  readonly reducedMotion?: boolean;
}

/** One desk with a screen, keyboard, chair and the agent's own items. Drawn in the desk's own frame. */
export function Desk({
  items,
  light,
  locked = false,
  screen = "normal",
  lantern = false,
  reducedMotion = false,
}: DeskProps) {
  return (
    <group>
      {lantern && <Lantern reducedMotion={reducedMotion} />}
      {light !== undefined && <TrafficLight light={light} />}
      {locked && <Padlock />}
      <Box size={[1.5, 0.08, 0.85]} at={[0, 0.78, -0.75]} color="#efe4d0" />
      <Box size={[0.07, 0.76, 0.75]} at={[-0.67, 0.38, -0.75]} color="#b99a77" />
      <Box size={[0.07, 0.76, 0.75]} at={[0.67, 0.38, -0.75]} color="#b99a77" />
      <Box size={[0.75, 0.48, 0.05]} at={[0, 1.12, -1.02]} color="#2a2e33" />
      <Box
        size={[0.68, 0.4, 0.02]}
        at={[0, 1.12, -0.995]}
        color={screen === "terminal" ? TERMINAL_SCREEN : "#8fc0e6"}
      />
      <Box size={[0.08, 0.24, 0.08]} at={[0, 0.9, -1.04]} color="#2a2e33" />
      <Box size={[0.55, 0.03, 0.2]} at={[0, 0.83, -0.55]} color="#d9d4ca" />
      <Box size={[0.6, 0.09, 0.6]} at={[0, 0.48, 0.05]} color="#33393f" />
      <Box size={[0.6, 0.6, 0.08]} at={[0, 0.82, 0.33]} color="#33393f" />
      <Cylinder top={0.04} bottom={0.04} height={0.4} at={[0, 0.24, 0.05]} color="#777777" sides={6} />
      {items.slice(0, SPOTS.length).map((item, i) => {
        const draw = ITEMS.get(item);
        const [x = 0, z = 0] = SPOTS.at(i) ?? [];
        return draw ? <group key={`${item}-${String(i)}`}>{draw(x, z)}</group> : null;
      })}
    </group>
  );
}
