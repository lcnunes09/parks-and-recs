import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute } from "three";
import type { GrowthPart } from "../office-model/growth-parts.ts";

/**
 * Joins many boxes into one geometry with a colour on every corner, so every wall post, rail, floor and rug of a
 * grown office is one draw call and not hundreds (spec: bigger-office, "Performance"). Drawing only: what stands
 * and where is decided in `office-model/growth-parts.ts`.
 */
export function mergeParts(parts: readonly GrowthPart[]): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const colour: number[] = [];
  const paint = new Color();
  for (const { size, at, colour: hex } of parts) {
    const box = new BoxGeometry(size[0], size[1], size[2]).translate(at[0], at[1], at[2]).toNonIndexed();
    paint.set(hex);
    const p = box.attributes["position"];
    const n = box.attributes["normal"];
    if (p === undefined || n === undefined) continue;
    for (let i = 0; i < p.count; i += 1) {
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      colour.push(paint.r, paint.g, paint.b);
    }
    box.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute("position", new Float32BufferAttribute(position, 3));
  merged.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  merged.setAttribute("color", new Float32BufferAttribute(colour, 3));
  return merged;
}
