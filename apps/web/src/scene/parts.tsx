import { useMemo } from "react";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from "three";

/** Small building blocks, so every piece of furniture is a few readable lines (no model files needed). */
export type Vec3 = [number, number, number];

interface PartProps {
  readonly at: Vec3;
  readonly color: string;
  readonly turn?: number;
  readonly map?: Texture;
  readonly shadow?: boolean;
}

export function Box({ size, at, color, turn = 0, map, shadow = true }: PartProps & { readonly size: Vec3 }) {
  return (
    <mesh position={at} rotation-y={turn} castShadow={shadow} receiveShadow>
      <boxGeometry args={size} />
      <meshLambertMaterial color={map ? "#ffffff" : color} {...(map ? { map } : {})} />
    </mesh>
  );
}

export function Cylinder({
  top,
  bottom,
  height,
  at,
  color,
  sides = 16,
}: PartProps & {
  readonly top: number;
  readonly bottom: number;
  readonly height: number;
  readonly sides?: number;
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <cylinderGeometry args={[top, bottom, height, sides]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

export function Ball({
  radius,
  at,
  color,
  detail = 1,
}: PartProps & { readonly radius: number; readonly detail?: number }) {
  return (
    <mesh position={at} castShadow>
      <icosahedronGeometry args={[radius, detail]} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  );
}

export function Cone({
  radius,
  height,
  at,
  color,
  sides = 6,
}: PartProps & { readonly radius: number; readonly height: number; readonly sides?: number }) {
  return (
    <mesh position={at} castShadow>
      <coneGeometry args={[radius, height, sides]} />
      <meshLambertMaterial color={color} flatShading />
    </mesh>
  );
}

/**
 * A small texture painted on a canvas in the page (floor tiles, rugs, leaves). Nothing is downloaded, which
 * keeps the page working offline and inside its strict security policy.
 */
export function usePaintedTexture(
  size: readonly [number, number],
  paint: (g: CanvasRenderingContext2D, width: number, height: number) => void,
  repeat: readonly [number, number] = [1, 1],
): Texture | undefined {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = size;
    const g = canvas.getContext("2d");
    if (!g) return undefined;
    paint(g, canvas.width, canvas.height);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    return texture;
    // The painters are fixed functions in this folder, so painting once per mount is enough.
  }, []);
}
