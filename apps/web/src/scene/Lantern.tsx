import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { AdditiveBlending, type Mesh, type MeshBasicMaterial } from "three";
import { breath } from "../office-model/index.ts";
import { Box } from "./parts.tsx";

/** How high the lantern hangs over the desk top: above every name tag, so it shows from any camera angle. */
const HANG = 3.3;
const DESK_TOP = 0.86;
const WARM = "#ffcf6b";

/**
 * The lantern over a waiting desk (spec: needs-you-alert): a warm lamp, a soft beam down onto the desk and a
 * raised-hand sign, so it is a shape as well as a colour. It glows slowly (`breath`), and steadily with reduced
 * motion. Drawn in the desk's own frame, centred over the desk top.
 */
export function Lantern({ reducedMotion }: { readonly reducedMotion: boolean }) {
  const lamp = useRef<Mesh>(null);
  const beam = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const glow = breath(clock.elapsedTime, reducedMotion);
    if (lamp.current) (lamp.current.material as MeshBasicMaterial).opacity = glow;
    if (beam.current) (beam.current.material as MeshBasicMaterial).opacity = 0.3 * glow;
  });
  const beamHeight = HANG - DESK_TOP;
  return (
    <group position={[0, 0, -0.75]}>
      <Box size={[0.06, 0.5, 0.06]} at={[0, HANG + 0.55, 0]} color="#3a3f45" shadow={false} />
      <Box size={[0.56, 0.08, 0.56]} at={[0, HANG + 0.37, 0]} color="#3a3f45" shadow={false} />
      <mesh ref={lamp} position={[0, HANG + 0.1, 0]}>
        <boxGeometry args={[0.46, 0.46, 0.46]} />
        <meshBasicMaterial color={WARM} transparent opacity={1} />
      </mesh>
      <mesh ref={beam} position={[0, DESK_TOP + beamHeight / 2, 0]}>
        <coneGeometry args={[1, beamHeight, 16, 1, true]} />
        <meshBasicMaterial
          color={WARM}
          transparent
          opacity={0.3}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
      <Html position={[0, HANG + 1.05, 0]} center zIndexRange={[18, 0]}>
        <div className="lantern-sign" aria-hidden="true">
          ✋
        </div>
      </Html>
    </group>
  );
}
