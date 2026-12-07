import { Html } from "@react-three/drei";
import { petLiesDown, petSits, type PetLife } from "../office-model/index.ts";
import { Box, Cone } from "./parts.tsx";
import { Mover } from "./Mover.tsx";

/** How each pet looks. One table, so a third pet would be one new row. */
const LOOKS = {
  dog: { coat: "#c98b4a", dark: "#7a4f28", size: 1 },
  cat: { coat: "#8a8f99", dark: "#4f535b", size: 0.8 },
} as const;

/**
 * Pixel the dog or Mochi the cat, with a name tag. A napping pet lies down; a walking one stands; Pixel sits up
 * beside a waiting desk (needs-you-alert), or lies asleep there with reduced motion (`snap`).
 */
export function Pet({ pet, snap }: { readonly pet: PetLife; readonly snap: boolean }) {
  const { coat, dark, size } = pet.kind === "dog" ? LOOKS.dog : LOOKS.cat;
  const napping = petLiesDown(pet, snap);
  const sitting = !napping && petSits(pet);
  const lift = napping ? 0.12 : 0.3;
  return (
    <Mover at={pet.at} facing={undefined} snap={snap}>
      <group scale={size}>
        {/* Sitting: the back end down and the head up, so he looks like he is waiting with you. */}
        <group position={[0, lift + 0.08, 0]} rotation-x={sitting ? 0.45 : 0}>
          <Box size={[0.36, 0.28, 0.7]} at={[0, 0, 0]} color={coat} />
        </group>
        <Box size={[0.3, 0.28, 0.3]} at={[0, lift + 0.26, -0.42]} color={coat} />
        <Box size={[0.08, 0.06, 0.04]} at={[0, lift + 0.2, -0.58]} color="#1d2124" />
        {pet.kind === "dog"
          ? [-0.13, 0.13].map((x) => (
              <Box key={x} size={[0.08, 0.18, 0.12]} at={[x, lift + 0.32, -0.38]} color={dark} />
            ))
          : [-0.09, 0.09].map((x) => (
              <Cone key={x} radius={0.06} height={0.14} at={[x, lift + 0.46, -0.42]} color={dark} />
            ))}
        <Box
          size={[0.07, pet.kind === "cat" ? 0.4 : 0.07, pet.kind === "cat" ? 0.07 : 0.3]}
          at={[0, lift + (pet.kind === "cat" ? 0.3 : 0.18), 0.42]}
          color={dark}
        />
        {!napping &&
          [
            [-0.12, -0.25],
            [0.12, -0.25],
            [-0.12, 0.25],
            [0.12, 0.25],
          ].map(([x = 0, z = 0]) => (
            <Box key={`${String(x)},${String(z)}`} size={[0.08, 0.26, 0.08]} at={[x, 0.13, z]} color={dark} />
          ))}
      </group>
      <Html position={[0, 1.05, 0]} center zIndexRange={[19, 0]}>
        <div className="tag pet-tag">
          {pet.name}
          {napping && <span aria-hidden="true"> · z</span>}
        </div>
      </Html>
    </Mover>
  );
}
