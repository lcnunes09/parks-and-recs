import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, SRGBColorSpace, type Mesh, type MeshBasicMaterial } from "three";
import { QUEUE_COUNTER, sirenGlow, type ScreenView } from "@parks-and-recs/core";
import { Box } from "./parts.tsx";

const ORANGE = "#ff7a1a";
const GREEN = "#43c46f";
const OFF = "#3a3f45";

/** What the counter, the wall screen and the two lamps show. All of it comes from the office model; this only draws. */
export interface QueueCounterProps {
  /** The Needs you count, drawn as the big number. */
  readonly count: number;
  readonly screen: ScreenView;
  /** The steady green lamp for ready-to-merge (already decided by the switch and the pill's rule). */
  readonly green: boolean;
  readonly reducedMotion: boolean;
}

/** A texture painted on a canvas, drawn again only when `paint` changes; the old one is freed. Text only, never HTML. */
function usePainted(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void) {
  const invalidate = useThree((state) => state.invalidate);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext("2d");
    if (!g) return undefined;
    paint(g);
    const painted = new CanvasTexture(canvas);
    painted.colorSpace = SRGBColorSpace;
    return painted;
  }, [width, height, paint]);
  useEffect(() => {
    invalidate();
    return () => {
      texture?.dispose();
    };
  }, [texture, invalidate]);
  return texture;
}

const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";

/** The big number: a count at 0 is dim, so a glance tells "nothing waits" from "something waits". */
export function paintNumber(g: CanvasRenderingContext2D, count: number): void {
  const { width, height } = g.canvas;
  g.fillStyle = "#1b1e22";
  g.fillRect(0, 0, width, height);
  g.textAlign = "center";
  g.fillStyle = "#9aa3ad";
  g.font = `600 ${String(Math.round(height * 0.15))}px ${FONT}`;
  g.fillText("WAITING FOR YOU", width / 2, height * 0.22);
  g.fillStyle = count > 0 ? ORANGE : "#6b737c";
  g.font = `800 ${String(Math.round(height * 0.66))}px ${FONT}`;
  g.fillText(count > 99 ? "99+" : String(count), width / 2, height * 0.88);
}

/** The wall screen: up to three lines (title, then the kind of ask), then "+N more", or "Nothing is waiting". */
export function paintScreen(g: CanvasRenderingContext2D, view: ScreenView): void {
  const { width, height } = g.canvas;
  g.fillStyle = "#1b1e22";
  g.fillRect(0, 0, width, height);
  g.textAlign = "left";
  g.fillStyle = "#9aa3ad";
  g.font = `700 ${String(Math.round(height * 0.1))}px ${FONT}`;
  g.fillText("NEEDS YOU", width * 0.05, height * 0.13);
  if (view.empty) {
    g.fillStyle = GREEN;
    g.font = `600 ${String(Math.round(height * 0.15))}px ${FONT}`;
    g.fillText("Nothing is waiting", width * 0.05, height * 0.55);
    return;
  }
  view.lines.forEach((line, i) => {
    const y = height * (0.33 + i * 0.25);
    g.fillStyle = "#f2f4f6";
    g.font = `600 ${String(Math.round(height * 0.125))}px ${FONT}`;
    g.fillText(line.title, width * 0.05, y);
    g.fillStyle = ORANGE;
    g.font = `500 ${String(Math.round(height * 0.085))}px ${FONT}`;
    g.fillText(line.kind, width * 0.05, y + height * 0.095);
  });
  if (view.more > 0) {
    g.fillStyle = "#9aa3ad";
    g.font = `600 ${String(Math.round(height * 0.095))}px ${FONT}`;
    g.fillText(`+${String(view.more)} more`, width * 0.05, height * 0.96);
  }
}

/**
 * The queue counter outside her corner office (spec: office-siren): a counter with the big number, a wall screen that
 * lists the first three asks, a silent orange siren lamp that pulses slowly (steady with reduced motion) and a steady
 * green lamp for pull requests ready to merge. Drawn in its own frame, turned to face her desk.
 */
export function QueueCounter({ count, screen, green, reducedMotion }: QueueCounterProps) {
  const siren = useRef<Mesh>(null);
  const halo = useRef<Mesh>(null);
  const { x, z } = QUEUE_COUNTER.footprint;
  const paintN = useMemo(
    () => (g: CanvasRenderingContext2D) => {
      paintNumber(g, count);
    },
    [count],
  );
  const paintS = useMemo(
    () => (g: CanvasRenderingContext2D) => {
      paintScreen(g, screen);
    },
    [screen],
  );
  const numberTexture = usePainted(320, 200, paintN);
  const screenTexture = usePainted(640, 360, paintS);

  useFrame(({ clock }) => {
    const glow = sirenGlow(count, clock.elapsedTime, reducedMotion);
    if (siren.current) (siren.current.material as MeshBasicMaterial).opacity = glow;
    if (halo.current) (halo.current.material as MeshBasicMaterial).opacity = glow * 0.35;
  });

  return (
    <group position={[x, 0.16, z]} rotation-y={QUEUE_COUNTER.facing}>
      <Box size={[2.2, 0.9, 0.8]} at={[0, 0.45, 0]} color="#8a6a4a" />
      <Box size={[2.3, 0.07, 0.9]} at={[0, 0.93, 0]} color="#6e5039" />
      <Box size={[1.7, 1.1, 0.08]} at={[0, 1.55, 0.05]} color="#2a2e33" />
      {numberTexture && (
        <mesh position={[0, 1.55, 0.095]}>
          <planeGeometry args={[1.62, 1.02]} />
          <meshBasicMaterial map={numberTexture} toneMapped={false} />
        </mesh>
      )}
      <Box size={[0.1, 2.3, 0.1]} at={[0, 1.2, -0.32]} color="#3a3f45" />
      <Box size={[3.3, 1.86, 0.1]} at={[0, 3.0, -0.32]} color="#2a2e33" />
      {screenTexture && (
        <mesh position={[0, 3.0, -0.265]}>
          <planeGeometry args={[3.2, 1.8]} />
          <meshBasicMaterial map={screenTexture} toneMapped={false} />
        </mesh>
      )}
      {/* Siren lamp: dark housing, orange glow only while asks wait. No sound, ever. */}
      <Box size={[0.3, 0.3, 0.3]} at={[-1.4, 4.12, -0.32]} color={OFF} />
      <mesh ref={siren} position={[-1.4, 4.12, -0.32]}>
        <boxGeometry args={[0.34, 0.34, 0.34]} />
        <meshBasicMaterial color={ORANGE} transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={halo} position={[-1.4, 4.12, -0.32]}>
        <boxGeometry args={[0.6, 0.6, 0.6]} />
        <meshBasicMaterial color={ORANGE} transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* Green lamp: steady, small, never pulses. */}
      <Box size={[0.2, 0.2, 0.2]} at={[1.5, 4.07, -0.32]} color={green ? GREEN : OFF} shadow={false} />
      {green && (
        <mesh position={[1.5, 4.07, -0.32]}>
          <boxGeometry args={[0.24, 0.24, 0.24]} />
          <meshBasicMaterial color={GREEN} />
        </mesh>
      )}
    </group>
  );
}
