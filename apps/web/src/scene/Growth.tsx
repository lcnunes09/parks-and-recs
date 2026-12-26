import { useEffect, useMemo } from "react";
import { layoutFor } from "@parks-and-recs/core";
import { CanvasTexture, SRGBColorSpace } from "three";
import { growthParts, type GrowthSign } from "../office-model/growth-parts.ts";
import { Plant, useFloorTexture, useLeafTexture } from "./Building.tsx";
import { mergeParts } from "./merge-parts.ts";
import { Box } from "./parts.tsx";

/** A painted name on the floor of a place (a pod, a hires block). Pure drawing: the words come from the model. */
function FloorSign({ sign }: { readonly sign: GrowthSign }) {
  const painted = useMemo(() => {
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d");
    if (!g) return undefined;
    const font = "600 34px Outfit, Inter, system-ui, sans-serif";
    g.font = font;
    const pad = 26;
    const width = Math.ceil(g.measureText(sign.text).width) + pad * 2 + 30;
    const height = 64;
    canvas.width = width;
    canvas.height = height;
    g.font = font;
    g.fillStyle = "rgba(255,255,255,0.86)";
    g.beginPath();
    g.roundRect(2, 2, width - 4, height - 4, height / 2.4);
    g.fill();
    g.strokeStyle = sign.colour;
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = sign.colour;
    g.beginPath();
    g.arc(pad + 4, height / 2, 10, 0, 7);
    g.fill();
    g.fillStyle = "#1d2124";
    g.textBaseline = "middle";
    g.fillText(sign.text, pad + 26, height / 2 + 2);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return { texture, ratio: width / height };
  }, [sign.text, sign.colour]);
  useEffect(() => () => painted?.texture.dispose(), [painted]);
  if (!painted) return null;
  const h = 0.9;
  return (
    <mesh position={sign.at} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[h * painted.ratio, h]} />
      <meshBasicMaterial
        map={painted.texture}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-2}
      />
    </mesh>
  );
}

/**
 * The part of the office that grows: hires blocks, the garden walk, the avenue and each role's street and pods
 * (spec: bigger-office). It draws what `growthParts(layoutFor(built))` says and nothing else; with no built places
 * it draws nothing, so the office looks as it did until the first hire.
 */
export function Growth({ built }: { readonly built: readonly string[] }) {
  const { pieces, signs } = useMemo(() => growthParts(layoutFor(built)), [built]);
  const floor = useFloorTexture(3.5);
  const leaves = useLeafTexture();

  const merged = useMemo(() => {
    const parts = pieces.flatMap((piece) => piece.parts);
    return {
      solid: mergeParts(parts.filter((p) => p.glass !== true && p.texture === undefined)),
      glass: mergeParts(parts.filter((p) => p.glass === true)),
      painted: parts.filter((p) => p.texture !== undefined),
    };
  }, [pieces]);
  useEffect(
    () => () => {
      merged.solid.dispose();
      merged.glass.dispose();
    },
    [merged],
  );

  if (pieces.length === 0) return null;
  return (
    <group name="growth">
      <mesh geometry={merged.solid} castShadow receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={merged.glass} renderOrder={1}>
        <meshLambertMaterial vertexColors transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {merged.painted.map((p) => {
        const map = p.texture === "floor" ? floor : leaves;
        return (
          <Box
            key={`${p.texture ?? ""}:${p.at.join(",")}`}
            size={[p.size[0], p.size[1], p.size[2]]}
            at={[p.at[0], p.at[1], p.at[2]]}
            color={p.colour}
            shadow={false}
            {...(map ? { map } : {})}
          />
        );
      })}
      {pieces.flatMap((piece) =>
        (piece.plants ?? []).map(([x, z]) => (
          <Plant key={`${piece.id}:${String(x)},${String(z)}`} x={x} z={z} />
        )),
      )}
      {signs.map((sign) => (
        <FloorSign key={sign.id} sign={sign} />
      ))}
    </group>
  );
}
