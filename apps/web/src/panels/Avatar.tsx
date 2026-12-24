import { lookFor, PORTRAIT_SIZE, portraitShapes, type FullLook, type Shape } from "../office-model/index.ts";
import type { Face } from "../office-model/chat/speaker.ts";

/** One shape from the portrait model as SVG. Colours go in attributes, so the page's CSP needs no inline styles. */
function ShapeSvg({ shape }: { readonly shape: Shape }) {
  switch (shape.kind) {
    case "rect":
      return (
        <rect
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          rx={shape.rx}
          fill={shape.fill}
        />
      );
    case "circle":
      return <circle cx={shape.cx} cy={shape.cy} r={shape.r} fill={shape.fill} />;
    case "line":
      return <path d={shape.d} stroke={shape.stroke} strokeWidth={shape.width} fill="none" />;
  }
}

/**
 * A round face portrait drawn from a look: the same skin, hair, accessory and shirt as the character
 * in the 3D room. It only decorates: the name is always written next to it, so screen readers skip it.
 */
function Portrait({ look, className }: { readonly look: FullLook; readonly className: string }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${String(PORTRAIT_SIZE)} ${String(PORTRAIT_SIZE)}`}
      aria-hidden="true"
    >
      {portraitShapes(look).map((shape, index) => (
        // The list never reorders, so the position is a stable key.
        <ShapeSvg key={index} shape={shape} />
      ))}
    </svg>
  );
}

/** An agent's face. */
export function Avatar({ row }: { readonly row: { readonly member: Face } }) {
  return <Portrait look={lookFor(row.member)} className="avatar" />;
}

/** You, the CEO, in the look you chose, with a gold ring. */
export function CeoAvatar({ look }: { readonly look: FullLook }) {
  return <Portrait look={look} className="avatar ceo" />;
}

/** A project's name on its own soft colour, the same everywhere in the window. */
export function ProjectChip({
  name,
  colour,
  solid = false,
}: {
  readonly name: string;
  readonly colour: string;
  /** The card's chip: always the same soft yellow, so its words keep their contrast in both looks. */
  readonly solid?: boolean;
}) {
  return (
    <span
      className={solid ? "project solid" : "project"}
      {...(solid ? {} : { style: { backgroundColor: colour } })}
    >
      {name}
    </span>
  );
}
