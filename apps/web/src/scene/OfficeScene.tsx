import { Html, OrbitControls, OrthographicCamera } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useRef, type ComponentRef } from "react";
import {
  doingNow,
  lookFor,
  placeForSeat,
  POSES,
  ROOM,
  STATUS,
  WING_WIDTH,
  wingsFor,
  type FullLook,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Building } from "./Building.tsx";
import { Character } from "./Character.tsx";
import { Desk } from "./Desk.tsx";
import { Lot } from "./Lot.tsx";

const CEO_LOOK: FullLook = {
  skin: "#e8b896",
  hair: "#2b1d14",
  style: "short",
  accessory: "none",
  shirt: "#1f2a24",
};
const START_ANGLE = Math.PI / 4;
interface CameraActions {
  readonly turn: (quarters: number) => void;
  readonly zoom: (factor: number) => void;
  readonly reset: () => void;
}

/** The camera buttons, stacked bottom right as in the prototype. A new button is one new row. */
const CAMERA_BUTTONS: readonly { label: string; icon: string; act: (c: CameraActions) => void }[] = [
  {
    label: "Turn left",
    icon: "⟲",
    act: (c) => {
      c.turn(-1);
    },
  },
  {
    label: "Turn right",
    icon: "⟳",
    act: (c) => {
      c.turn(1);
    },
  },
  {
    label: "Zoom in",
    icon: "+",
    act: (c) => {
      c.zoom(1.25);
    },
  },
  {
    label: "Zoom out",
    icon: "−",
    act: (c) => {
      c.zoom(0.8);
    },
  },
  {
    label: "Reset view",
    icon: "⤢",
    act: (c) => {
      c.reset();
    },
  },
];

const START_TILT = Math.PI / 3.4;

type Controls = ComponentRef<typeof OrbitControls>;

/** Name tag, project chip and speech bubble: HTML on top of the 3D room, so text stays crisp and escaped. */
function Tag({ row, onSelect }: { readonly row: AgentRow; readonly onSelect: (id: string) => void }) {
  const status = STATUS[row.state];
  const working = status.group === "working" || status.group === "needs-you";
  const bubble = working ? doingNow(row) : undefined;
  return (
    <Html position={[0, 2.5, 0]} center zIndexRange={[20, 0]}>
      <div className={`tag ${row.state === "blocked" ? "tag-waiting" : ""}`}>
        {bubble !== undefined && <div className="bubble">{bubble}</div>}
        <button
          type="button"
          onClick={() => {
            onSelect(row.agentId);
          }}
        >
          <span className="dot" style={{ backgroundColor: status.colour }} />
          {row.title}
          {status.tag !== undefined ? (
            <span className="chip">{status.tag}</span>
          ) : (
            working && row.project !== undefined && <span className="chip">{row.project}</span>
          )}
        </button>
      </div>
    </Html>
  );
}

function Agent({
  row,
  reducedMotion,
  onSelect,
}: {
  readonly row: AgentRow;
  readonly reducedMotion: boolean;
  readonly onSelect: (id: string) => void;
}) {
  const place = placeForSeat(row.member.seat);
  const pose = POSES[row.state];
  return (
    <group
      position={[place.x, 0.16, place.z]}
      rotation-y={place.facing}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(row.agentId);
      }}
    >
      <Desk items={row.member.desk} />
      <group position={[0, 0, pose.seated ? 0.05 : 0.7]}>
        <Character
          look={lookFor(row.member)}
          pose={pose}
          reducedMotion={reducedMotion}
          phase={row.member.seat * 0.7}
        />
      </group>
      <group rotation-y={-place.facing}>
        <Tag row={row} onSelect={onSelect} />
      </group>
    </group>
  );
}

/** You, the CEO, in the corner office. */
function Ceo({ reducedMotion }: { readonly reducedMotion: boolean }) {
  return (
    <group position={[9.2, 0.16, 7.2]} rotation-y={(-3 * Math.PI) / 4}>
      <Character look={CEO_LOOK} pose={POSES.done} reducedMotion={reducedMotion} />
      <Html position={[0, 2.4, 0]} center zIndexRange={[20, 0]}>
        <div className="tag tag-ceo">You · CEO</div>
      </Html>
    </group>
  );
}

/**
 * Starts the camera so the whole office fits, then lets the mouse or touch turn and zoom within limits.
 * The buttons outside the canvas use the same controls through `controlsRef`.
 */
function CameraRig({
  wings,
  controlsRef,
}: {
  readonly wings: number;
  readonly controlsRef: React.RefObject<Controls | null>;
}) {
  const { size, camera } = useThree();
  const centreX = (wings * WING_WIDTH) / 2;
  const span = ROOM.width + wings * WING_WIDTH + 10;

  useEffect(() => {
    camera.zoom = Math.max(8, Math.min(60, size.width / (span * 1.1)));
    camera.updateProjectionMatrix();
    const controls = controlsRef.current;
    if (controls) {
      controls.target.set(centreX, 0, 0);
      controls.update();
      controls.saveState();
    }
  }, [camera, size.width, span, centreX, controlsRef]);

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableDamping
      minPolarAngle={0.5}
      maxPolarAngle={1.25}
      minZoom={8}
      maxZoom={90}
    />
  );
}

export interface OfficeSceneProps {
  readonly rows: readonly AgentRow[];
  readonly reducedMotion: boolean;
  readonly onSelect: (agentId: string) => void;
}

/** The 3D office. Reads only what it is given and draws it; all decisions live in the office model. */
export default function OfficeScene({ rows, reducedMotion, onSelect }: OfficeSceneProps) {
  const controls = useRef<Controls | null>(null);
  const wings = wingsFor(rows.map((r) => r.member.seat));
  const distance = 60;

  const turn = (quarters: number) => {
    const c = controls.current;
    if (!c) return;
    c.setAzimuthalAngle(c.getAzimuthalAngle() + (quarters * Math.PI) / 2);
    c.update();
  };
  const zoom = (factor: number) => {
    const c = controls.current;
    if (!c) return;
    c.object.zoom = Math.max(8, Math.min(90, c.object.zoom * factor));
    c.object.updateProjectionMatrix();
    c.update();
  };

  return (
    <section className="room" aria-label="The office">
      <Canvas shadows="percentage" dpr={[1, 2]} frameloop={reducedMotion ? "demand" : "always"}>
        <color attach="background" args={["#86bd62"]} />
        <OrthographicCamera
          makeDefault
          position={[
            distance * Math.sin(START_TILT) * Math.sin(START_ANGLE),
            distance * Math.cos(START_TILT),
            distance * Math.sin(START_TILT) * Math.cos(START_ANGLE),
          ]}
          near={-200}
          far={400}
        />
        <hemisphereLight args={["#ffffff", "#7a9a6a", 1.6]} />
        <directionalLight position={[20, 30, 12]} intensity={1.8} castShadow shadow-mapSize={[2048, 2048]}>
          <orthographicCamera attach="shadow-camera" args={[-40, 40, 30, -30, 1, 100]} />
        </directionalLight>
        <Lot />
        <Building wings={wings} />
        {rows.map((row) => (
          <Agent key={row.agentId} row={row} reducedMotion={reducedMotion} onSelect={onSelect} />
        ))}
        <Ceo reducedMotion={reducedMotion} />
        <CameraRig wings={wings} controlsRef={controls} />
      </Canvas>
      <div className="camera-buttons" role="group" aria-label="Camera">
        {CAMERA_BUTTONS.map(({ label, icon, act }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            onClick={() => {
              act({ turn, zoom, reset: () => controls.current?.reset() });
            }}
          >
            {icon}
          </button>
        ))}
      </div>
    </section>
  );
}
