import { Html, Line, OrbitControls, OrthographicCamera } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import type { Mesh } from "three";
import { useStore } from "zustand";
import { useSpreadTags } from "./use-spread-tags.ts";
import {
  atGate,
  ceoDrawn,
  deskEffect,
  doingNow,
  workBubble,
  drawnAgent,
  boardFlags,
  foodBubble,
  glanceAim,
  handOffs,
  lightFor,
  inTheCloud,
  moodOf,
  nameOf,
  nameOrId,
  isClick,
  lookFor,
  placeOf,
  ROOM,
  runBadge,
  showsLantern,
  STATUS,
  WING_WIDTH,
  wingsFor,
  type AgentLife,
  type BoardFlag,
  type DeskEffect,
  type FullLook,
  type ReleasesView,
} from "../office-model/index.ts";
import { QueueStatus } from "./QueueStatus.tsx";
import { QueueCounter, type QueueCounterProps } from "./QueueCounter.tsx";
import { createLifeStore, type LifeStore } from "../store/life-store.ts";
import type { AgentRow } from "../store/office-store.ts";
import { BadgeIcon, OutsideToolChip, ToolIcon } from "../panels/HarnessIcons.tsx";
import { TokenPill } from "../panels/TokenPill.tsx";
import { Building } from "./Building.tsx";
import { Growth } from "./Growth.tsx";
import { Character } from "./Character.tsx";
import { Desk } from "./Desk.tsx";
import { ReleaseBoardProp } from "./ReleaseBoardProp.tsx";
import { DeskEffects } from "./DeskEffects.tsx";
import { Lot } from "./Lot.tsx";
import { Mover } from "./Mover.tsx";
import { Pet } from "./Pet.tsx";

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
function Tag({
  row,
  food,
  said,
  effect = "none",
  onSelect,
  titleOf,
  picked = false,
}: {
  readonly row: AgentRow;
  /** This agent's card is open: its speech bubble shows (the others only speak when they need you). */
  readonly picked?: boolean;
  /** The desk's effect, named on the tag so tests can see it; the effect itself is drawn in 3D. */
  readonly effect?: DeskEffect;
  /** What the agent is saying in a conversation with other free agents (office chat). */
  readonly said?: string | undefined;
  /** What the agent is eating at the lunch table; work always comes first in the bubble. */
  readonly food?: string | undefined;
  readonly onSelect: (id: string) => void;
  /** Names another agent, for a helper's badge. */
  readonly titleOf: (agentId: string) => string;
}) {
  const status = STATUS[row.state];
  const working = status.group === "working" || status.group === "needs-you";
  // Work always comes first in the bubble, then chat, then lunch.
  const bubble = working ? workBubble(row, picked) : (said ?? food);
  const chatting = !working && said !== undefined;
  return (
    <Html position={[0, 2.5, 0]} center zIndexRange={[20, 0]}>
      <div
        className={`tag ${row.state === "blocked" ? "tag-waiting" : ""}`}
        data-effect={effect}
        data-agent={row.agentId}
      >
        {bubble !== undefined && <div className={chatting ? "bubble said" : "bubble"}>{bubble}</div>}
        {bubble !== undefined && <span className="bubble-tail" aria-hidden="true" />}
        <button
          type="button"
          aria-label={row.newHire === true ? `${nameOf(row)} — New, has not reported yet` : undefined}
          title={row.newHire === true ? `${nameOf(row)} — New, has not reported yet` : undefined}
          onClick={() => {
            onSelect(row.agentId);
          }}
        >
          {row.newHire === true ? (
            <span className="dot dot-new" aria-hidden="true" />
          ) : (
            <span className="dot" style={{ backgroundColor: status.colour }} />
          )}
          <BadgeIcon badge={runBadge(row, titleOf)} />
          {nameOf(row)}
          {row.newHire === true && <span className="pill-new">New</span>}
          {row.state === "calling_tool" && row.tool !== undefined && (
            <ToolIcon tool={row.tool} words={doingNow(row)} />
          )}
          {row.newHire === true ? null : status.tag !== undefined ? (
            <span className="chip">{status.tag}</span>
          ) : (
            working && row.project !== undefined && <span className="chip">{row.project}</span>
          )}
          {inTheCloud(row) && <span className="chip chip-cloud">In the cloud</span>}
          <OutsideToolChip row={row} />
          <TokenPill row={row} />
        </button>
      </div>
    </Html>
  );
}

/**
 * One agent: the desk stays at the seat; the person is drawn wherever office life says, with the status pose
 * at the desk and a life pose (walking, sitting, playing) elsewhere. The name tag follows the person, or stays
 * at the empty desk while they are off shift.
 */
function Agent({
  row,
  life,
  seen,
  reducedMotion,
  onSelect,
  titleOf,
  lanternOn,
  picked,
  board,
}: {
  readonly row: AgentRow;
  readonly picked: boolean;
  /** Rosa's cork board (only her desk has one): the flags to draw and what a click does. */
  readonly board?: { readonly flags: readonly BoardFlag[]; readonly onOpen: () => void } | undefined;
  /** Answers you marked "Got it", so a seen answer stops glowing. */
  readonly seen: ReadonlySet<string>;
  readonly titleOf: (agentId: string) => string;
  readonly life: LifeStore;
  readonly reducedMotion: boolean;
  readonly onSelect: (id: string) => void;
  /** "Lantern over the desk" is on (needs-you-alert). */
  readonly lanternOn: boolean;
}) {
  const place = placeOf(row);
  const lived: AgentLife | undefined = useStore(life, (s) => s.world.agents.get(row.agentId));
  const said = useStore(life, (s) => s.speaking.get(row.agentId));
  const drawn = drawnAgent(row.state, lived, place.facing);
  const effect = deskEffect(row, seen, drawn.atDesk && drawn.pose.present);
  const select = () => {
    onSelect(row.agentId);
  };
  return (
    <>
      <group
        position={[place.x, 0.16, place.z]}
        rotation-y={place.facing}
        onClick={(event) => {
          event.stopPropagation();
          select();
        }}
      >
        <Desk
          items={row.member.desk}
          light={lightFor(row.state)}
          locked={atGate(row)}
          screen={effect === "run" ? "terminal" : "normal"}
          lantern={showsLantern(row, lanternOn)}
          reducedMotion={reducedMotion}
        />
        <DeskEffects effect={effect} reducedMotion={reducedMotion} />
        {board !== undefined && <ReleaseBoardProp flags={board.flags} onOpen={board.onOpen} />}
        {!drawn.pose.present && <Tag row={row} onSelect={onSelect} titleOf={titleOf} picked={picked} />}
      </group>
      {drawn.pose.present && (
        <Mover at={lived?.at ?? place} facing={drawn.facing} snap={reducedMotion} onClick={select}>
          <group position={[0, 0, drawn.atDesk ? (drawn.pose.seated ? 0.05 : 0.7) : 0]}>
            <Character
              look={lookFor(row.member)}
              pose={drawn.pose}
              reducedMotion={reducedMotion}
              phase={row.member.seat * 0.7}
              mood={moodOf(row.state, lived)}
            />
          </group>
          <Tag
            row={row}
            food={foodBubble(lived)}
            said={said}
            effect={effect}
            onSelect={onSelect}
            titleOf={titleOf}
            picked={picked}
          />
        </Mover>
      )}
    </>
  );
}

/**
 * Dotted lines between a helper's desk and the desk of the agent that started it, while the hand-off is open
 * (harness in the office). Drawn at desk-top height so they read as "working together", not as a path.
 */
function HandOffLines({ rows }: { readonly rows: readonly AgentRow[] }) {
  const seatOf = new Map(rows.map((r) => [r.agentId, placeOf(r)]));
  return handOffs(rows).map(({ from, to }) => {
    const a = seatOf.get(from);
    const b = seatOf.get(to);
    if (!a || !b) return null;
    return (
      <Line
        key={`${from}->${to}`}
        points={[
          [a.x, 1.4, a.z],
          [(a.x + b.x) / 2, 2.2, (a.z + b.z) / 2],
          [b.x, 1.4, b.z],
        ]}
        color="#3f7cc4"
        lineWidth={3}
        dashed
        dashSize={0.25}
        gapSize={0.18}
      />
    );
  });
}

/** You, wherever you walked: seated at your desk at home, standing or walking elsewhere. */
function Ceo({
  look,
  life,
  reducedMotion,
  glancing,
}: {
  readonly look: FullLook;
  readonly life: LifeStore;
  readonly reducedMotion: boolean;
  /** She is looking at the wall screen (office-siren). */
  readonly glancing: boolean;
}) {
  const ceo = useStore(life, (s) => s.ceo);
  const drawn = ceoDrawn(ceo);
  const aim = glanceAim(ceo, glancing, reducedMotion);
  return (
    <Mover at={ceo.at} facing={aim.facing ?? drawn.facing} snap={reducedMotion}>
      <Character look={look} pose={drawn.pose} reducedMotion={reducedMotion} headTurn={aim.head ?? 0} />
      <Html position={[0, 2.4, 0]} center zIndexRange={[20, 0]}>
        <div className="tag tag-ceo">You · CEO</div>
      </Html>
    </Mover>
  );
}

/** The ping-pong ball: only in play when two agents are playing, and never with reduced motion. */
function PingPongBall({
  life,
  reducedMotion,
}: {
  readonly life: LifeStore;
  readonly reducedMotion: boolean;
}) {
  const ball = useRef<Mesh>(null);
  const playing = useStore(
    life,
    (s) =>
      [...s.world.agents.values()].filter(
        ({ plan }) => plan.kind === "spot" && plan.spot === "games" && plan.playing,
      ).length >= 2,
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 2.2;
    ball.current?.position.set(9.5 + Math.sin(t) * 1.4, 1.15 + Math.abs(Math.cos(t)) * 0.35, -6.5);
  });
  if (!playing || reducedMotion) return null;
  return (
    <mesh ref={ball} position={[9.5, 1.15, -6.5]}>
      <sphereGeometry args={[0.07, 8, 8]} />
      <meshLambertMaterial color="#ffffff" />
    </mesh>
  );
}

/**
 * Click to walk: an invisible sheet over the whole floor and lot. Only a real click counts; a press that moved
 * (turning or panning the camera) is ignored. Your own desk is a separate target that walks you back to it.
 */
function WalkableFloor({ life }: { readonly life: LifeStore }) {
  return (
    <>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, 0.2, 0]}
        onClick={(event) => {
          if (!isClick(event.delta)) return;
          event.stopPropagation();
          life.getState().walkTo({ x: event.point.x, z: event.point.z });
        }}
      >
        <planeGeometry args={[140, 90]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh
        position={[10.6, 0.7, 6.4]}
        onClick={(event) => {
          if (!isClick(event.delta)) return;
          event.stopPropagation();
          life.getState().walkToPlace("desk");
        }}
      >
        <boxGeometry args={[2.4, 1.2, 1.2]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  );
}

function Pets({ life, reducedMotion }: { readonly life: LifeStore; readonly reducedMotion: boolean }) {
  const pets = useStore(life, (s) => s.pets);
  return pets.map((pet) => <Pet key={pet.id} pet={pet} snap={reducedMotion} />);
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
  readonly ceoLook: FullLook;
  /** Office life: where everyone is. Left out, everyone stays at their desks (as before office life). */
  readonly life?: LifeStore;
  /** Answers you marked "Got it" (For you). Left out, every waiting answer glows. */
  readonly seen?: ReadonlySet<string>;
  /** "Lantern over the desk" (needs-you-alert). On if left out. */
  readonly lantern?: boolean;
  /** The agent whose card is open; only it (and anyone who needs you) has a speech bubble. */
  readonly picked?: string | undefined;
  /** Rosa's releases: her cork board by the desk shows a flag per project. Left out, there is no board. */
  readonly releases?: ReleasesView;
  /** A click on the cork board opens the release board panel. */
  readonly onOpenReleaseBoard?: () => void;
  /** The queue counter, wall screen and lamps, and whether she is glancing at the screen (office-siren). */
  readonly queue?: Omit<QueueCounterProps, "reducedMotion"> & { readonly glancing: boolean };
  /** The places the office has built so far, in the order they were first needed (`hires:0`, `street:builder`, …). */
  readonly built?: readonly string[];
}

const NOTHING_SEEN: ReadonlySet<string> = new Set();
const NOTHING_BUILT: readonly string[] = [];

/** The 3D office. Reads only what it is given and draws it; all decisions live in the office model. */
export default function OfficeScene({
  rows,
  reducedMotion,
  onSelect,
  ceoLook,
  life,
  seen = NOTHING_SEEN,
  lantern = true,
  picked,
  releases,
  onOpenReleaseBoard,
  queue,
  built = NOTHING_BUILT,
}: OfficeSceneProps) {
  const controls = useRef<Controls | null>(null);
  const roomRef = useRef<HTMLElement>(null);
  useSpreadTags(roomRef);
  const still = useMemo(() => createLifeStore(), []);
  const lifeStore = life ?? still;
  const wings = wingsFor(rows.map((r) => r.member.seat));
  const flags = useMemo(() => (releases === undefined ? [] : boardFlags(releases)), [releases]);
  const titleOf = (agentId: string) =>
    nameOrId(
      rows.find((r) => r.agentId === agentId),
      agentId,
    );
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
    <section className="room" aria-label="The office" ref={roomRef}>
      {queue && <QueueStatus count={queue.count} screen={queue.screen} />}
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
        <Building wings={wings} hall={built.some((id) => id.startsWith("hires:"))} />
        <Growth built={built} />
        {rows.map((row) => (
          <Agent
            key={row.agentId}
            row={row}
            life={lifeStore}
            seen={seen}
            reducedMotion={reducedMotion}
            onSelect={onSelect}
            titleOf={titleOf}
            lanternOn={lantern}
            picked={picked === row.agentId}
            board={
              row.agentId === "release-keeper" && releases !== undefined && onOpenReleaseBoard !== undefined
                ? { flags, onOpen: onOpenReleaseBoard }
                : undefined
            }
          />
        ))}
        <HandOffLines rows={rows} />
        <Ceo
          look={ceoLook}
          life={lifeStore}
          reducedMotion={reducedMotion}
          glancing={queue?.glancing ?? false}
        />
        {queue && (
          <QueueCounter
            count={queue.count}
            screen={queue.screen}
            green={queue.green}
            reducedMotion={reducedMotion}
          />
        )}
        <Pets life={lifeStore} reducedMotion={reducedMotion} />
        <WalkableFloor life={lifeStore} />
        <PingPongBall life={lifeStore} reducedMotion={reducedMotion} />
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
