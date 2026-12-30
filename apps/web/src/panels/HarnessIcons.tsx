import {
  howItRuns,
  outsideToolChip,
  permissionChips,
  toolKind,
  type BadgeKind,
  type ChipLevel,
  type HarnessRow,
  type RunBadge,
  type ToolKind,
} from "../office-model/index.ts";

/**
 * Small line icons for name tags (harness in the office). Plain SVG paths, so they stay crisp at any zoom and
 * need no images. Each has a text label, so screen readers say what colour and shape cannot.
 */
const BADGE_PATHS: ReadonlyMap<BadgeKind, string> = new Map([
  // A laptop.
  ["computer", "M3 4h10v6H3z M1 12h14"],
  // A clock.
  ["schedule", "M8 2a6 6 0 1 0 0.01 0 M8 5v3l2 2"],
  // Two linked rings: working for someone.
  ["helper", "M6 5a3 3 0 1 0 0.01 0 M10 5a3 3 0 1 0 0.01 0"],
  // A cloud.
  ["cloud", "M4 12h8a3 3 0 0 0 0-6a4 4 0 0 0-7.5 1A2.5 2.5 0 0 0 4 12z"],
]);

const TOOL_PATHS: ReadonlyMap<ToolKind, string> = new Map([
  // A magnifying glass.
  ["reading", "M7 3a4 4 0 1 0 0.01 0 M10 10l4 4"],
  // A pencil.
  ["editing", "M3 13l1-4 7-7 3 3-7 7z M9 4l3 3"],
  // A command prompt: >_
  ["command", "M3 4l4 4-4 4 M8 12h5"],
  // A globe.
  ["web", "M8 2a6 6 0 1 0 0.01 0 M2 8h12 M8 2c-3 3-3 9 0 12 M8 2c3 3 3 9 0 12"],
  // A cog-like dot.
  ["other", "M8 5a3 3 0 1 0 0.01 0 M8 1v2 M8 13v2 M1 8h2 M13 8h2"],
]);

function LineIcon({
  d,
  label,
  className,
}: {
  readonly d: string;
  readonly label: string;
  readonly className: string;
}) {
  return (
    <svg className={`line-icon ${className}`} viewBox="0 0 16 16" role="img" aria-label={label}>
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Where the agent runs, or whose helper it is: "Runs on a schedule", "Helper of Generalist". */
export function BadgeIcon({ badge }: { readonly badge: RunBadge }) {
  return (
    <LineIcon d={BADGE_PATHS.get(badge.kind) ?? ""} label={badge.words} className={`badge-${badge.kind}`} />
  );
}

/** A small chip naming the outside tool an agent works through, read aloud as "Runs in OpenAI Codex". */
export function OutsideToolChip({ row }: { readonly row: Pick<HarnessRow, "member" | "outsideTool"> }) {
  const chip = outsideToolChip(row);
  if (chip === undefined) return null;
  return (
    <span className="chip chip-tool" role="img" aria-label={chip.words}>
      {chip.text}
    </span>
  );
}

/** The kind of tool in use, labelled with the same words as the doing-now line ("Editing a file"). */
export function ToolIcon({ tool, words }: { readonly tool: string; readonly words: string }) {
  const kind = toolKind(tool);
  return <LineIcon d={TOOL_PATHS.get(kind) ?? ""} label={words} className={`tool-${kind}`} />;
}

const CHIP_WORDS: ReadonlyMap<ChipLevel, string> = new Map([
  ["can", "Can use"],
  ["ask", "Needs your OK"],
  ["cannot", "Can't use"],
]);

/**
 * The card's "How it runs" section: the facts, then the permissions as chips grouped by colour. Each group is
 * named in words ("Can use"), so the colours are never the only way to tell them apart.
 */
export function HowItRuns({
  row,
  titleOf,
  now,
  model,
}: {
  readonly row: HarnessRow;
  readonly titleOf: (agentId: string) => string;
  readonly now: number;
  /** The Model line with where it came from, and one line per shift (spec: model-rules). Left out, the plain model. */
  readonly model?: { readonly line: string; readonly shifts: readonly string[] };
}) {
  const facts = howItRuns(row, titleOf, now).flatMap(([label, words]): [string, string][] =>
    label !== "Model" || model === undefined
      ? [[label, words]]
      : [[label, model.line], ...model.shifts.map((shift): [string, string] => ["Shift", shift])],
  );
  const chips = permissionChips(row.member.harness, row.outsideTool);
  const levels = [...CHIP_WORDS.keys()].filter((level) => chips.some((c) => c.level === level));
  return (
    <section className="how-it-runs" aria-label="How it runs">
      <h3>How it runs</h3>
      <dl>
        {facts.map(([label, words]) => (
          <div key={`${label}:${words}`}>
            <dt>{label}</dt>
            <dd>{words}</dd>
          </div>
        ))}
      </dl>
      {levels.map((level) => (
        <div key={level} className={`chips chips-${level}`}>
          <span className="chips-label">{CHIP_WORDS.get(level)}</span>
          {chips
            .filter((c) => c.level === level)
            .map((c) => (
              <span key={c.words} className={`perm perm-${level}`}>
                {c.words}
              </span>
            ))}
        </div>
      ))}
    </section>
  );
}
