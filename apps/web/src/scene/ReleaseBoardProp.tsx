import { Html } from "@react-three/drei";
import { projectColour, projectOf, type BoardFlag, type FlagKind } from "../office-model/index.ts";
import { Box } from "./parts.tsx";

const FLAG_COLOURS: Readonly<Record<FlagKind, string>> = {
  waiting: "#e8672a",
  stopped: "#8a8f96",
  held: "#e2b33c",
  done: "#3f9a5f",
};

const WORDS: Readonly<Record<FlagKind, string>> = {
  waiting: "needs you",
  stopped: "stopped",
  held: "held",
  done: "released",
};

/** A short line for the label under the board, so the board can be used without the 3D picture. */
export function boardLabel(flags: readonly BoardFlag[]): string {
  const waiting = flags.filter((f) => f.kind === "waiting").length;
  return waiting > 0 ? `Release board · ${String(waiting)} waiting` : "Release board";
}

export interface ReleaseBoardPropProps {
  readonly flags: readonly BoardFlag[];
  readonly onOpen: () => void;
}

/**
 * Rosa's cork board, beside her desk: a pin per project with a flag in the colour of its state, drawn in the
 * desk's own frame. Clicking it (or its label) opens the release board panel. It only draws what the office
 * says; nothing here can release anything.
 */
export function ReleaseBoardProp({ flags, onOpen }: ReleaseBoardPropProps) {
  return (
    <group
      position={[1.55, 0, -0.75]}
      rotation-y={Math.PI / 2}
      scale={1.3}
      onClick={(event) => {
        event.stopPropagation();
        onOpen();
      }}
    >
      <Box size={[0.05, 1.1, 0.05]} at={[-0.4, 0.55, 0]} color="#7a5c3c" />
      <Box size={[0.05, 1.1, 0.05]} at={[0.4, 0.55, 0]} color="#7a5c3c" />
      <Box size={[0.95, 0.75, 0.05]} at={[0, 1.1, 0]} color="#8a6540" />
      <Box size={[0.85, 0.65, 0.07]} at={[0, 1.1, 0]} color="#c99a63" />
      {flags.slice(0, 6).map((flag, i) => {
        const x = -0.28 + (i % 3) * 0.28;
        const y = 1.28 - Math.floor(i / 3) * 0.3;
        return (
          <group key={flag.repo} position={[x, y, 0]}>
            <Box size={[0.2, 0.14, 0.09]} at={[0, 0, 0]} color={projectColour(projectOf(flag.repo))} />
            <Box size={[0.1, 0.1, 0.12]} at={[0.05, -0.1, 0]} color={FLAG_COLOURS[flag.kind]} />
          </group>
        );
      })}
      <Html position={[0, 1.75, 0]} center zIndexRange={[20, 0]}>
        <button
          type="button"
          className="board-tag"
          onClick={onOpen}
          title={flags.map((f) => `${projectOf(f.repo)}: ${WORDS[f.kind]}`).join(", ")}
        >
          {boardLabel(flags)}
        </button>
      </Html>
    </group>
  );
}
