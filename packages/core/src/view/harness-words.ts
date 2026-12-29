import type { PermissionMode } from "../events/index.ts";
import type { WorkState } from "../state/index.ts";
import type { Harness } from "../team/index.ts";
import { agoWords } from "./since.ts";
import { STATUS, type AgentView, type StatusGroup } from "./status.ts";

/**
 * Harness in the office: how each agent is set up to work, in plain words. One table per idea (Open/Closed: a new
 * tool, rule or mode is one new row). Only facts the office was given are shown; a missing one says "Unknown".
 */

/** What the harness pieces need from a panel row: its live facts and its roster entry's harness. */
export interface HarnessRow {
  readonly helperOf?: string | undefined;
  readonly runsIn?: AgentView["runsIn"];
  /** Which of your computers it runs on, when the office shares (one-office). */
  readonly device?: string | undefined;
  /** Where a cloud request came from (cloud work only): the environment's name and Claude Code's start code. */
  readonly cloudEnv?: string | undefined;
  readonly startedFrom?: string | undefined;
  readonly lastHeardAt?: number | undefined;
  readonly permissionMode?: PermissionMode | undefined;
  /** The model the session itself reported, when Claude Code sent it. */
  readonly model?: string | undefined;
  /** The outside tool the active session runs in, when not Claude Code (add-antigravity-agent). */
  readonly outsideTool?: string | undefined;
  readonly member: { readonly harness?: Harness | undefined };
}

// ---------- where it runs ----------

export type BadgeKind = "computer" | "schedule" | "helper" | "cloud";

export interface RunBadge {
  readonly kind: BadgeKind;
  /** What the badge says to a screen reader, and the card's "Runs on" line. */
  readonly words: string;
}

const RUN_BADGES: ReadonlyMap<Exclude<BadgeKind, "helper">, { words: string; card: string }> = new Map([
  ["computer", { words: "Runs on your computer", card: "Your computer" }],
  ["schedule", { words: "Runs on a schedule", card: "A schedule" }],
  ["cloud", { words: "Runs in the cloud", card: "Claude's cloud" }],
]);

function runsOn(row: HarnessRow): Exclude<BadgeKind, "helper"> {
  if (row.runsIn === "cloud") return "cloud";
  return row.member.harness?.runsOn === "schedule" ? "schedule" : "computer";
}

/** The named computer, when the office knows it and the work is not in the cloud or on a schedule. */
function computerName(row: HarnessRow, kind: Exclude<BadgeKind, "helper">): string | undefined {
  return kind === "computer" ? row.device : undefined;
}

/** The name tag's badge: a helper says who started it; otherwise where the agent runs. */
export function runBadge(row: HarnessRow, titleOf: (agentId: string) => string): RunBadge {
  if (row.helperOf !== undefined) return { kind: "helper", words: `Helper of ${titleOf(row.helperOf)}` };
  const kind = runsOn(row);
  const computer = computerName(row, kind);
  return {
    kind,
    words: computer === undefined ? (RUN_BADGES.get(kind)?.words ?? "") : `Runs on ${computer}`,
  };
}

/**
 * Claude Code's start codes in words. A code missing here still shows as it is, so a new surface is visible the
 * first time it appears; adding its words is one new row. The phone or computer you typed on is never known.
 */
const START_WORDS: ReadonlyMap<string, string> = new Map([["remote_projects", "A Claude project"]]);

/** The card's "Runs on" words: a named computer, or a cloud environment you named, or the plain place. */
function runsOnWords(row: HarnessRow, kind: Exclude<BadgeKind, "helper">): string {
  const place = computerName(row, kind) ?? RUN_BADGES.get(kind)?.card ?? UNKNOWN;
  return kind === "cloud" && row.cloudEnv !== undefined ? `${place} · ${row.cloudEnv}` : place;
}

/** "Started from", only for cloud work that gave a start code. */
function startedFrom(row: HarnessRow, kind: Exclude<BadgeKind, "helper">): [string, string][] {
  if (kind !== "cloud" || row.startedFrom === undefined) return [];
  return [["Started from", START_WORDS.get(row.startedFrom) ?? row.startedFrom]];
}

// ---------- tools ----------

export type ToolKind = "reading" | "editing" | "command" | "web" | "other";

const TOOL_KINDS: ReadonlyMap<string, ToolKind> = new Map([
  ["Read", "reading"],
  ["Grep", "reading"],
  ["Glob", "reading"],
  ["read_file", "reading"],
  ["Edit", "editing"],
  ["Write", "editing"],
  ["NotebookEdit", "editing"],
  ["edit_file", "editing"],
  ["write_file", "editing"],
  ["Bash", "command"],
  ["run_command", "command"],
  ["WebFetch", "web"],
  ["WebSearch", "web"],
  ["search_web", "web"],
]);

/** The kind of a tool, from its name only (never its input). Anything not in the table is "other". */
export function toolKind(tool: string): ToolKind {
  return TOOL_KINDS.get(tool) ?? "other";
}

const GATE_WORDS: ReadonlyMap<ToolKind, string> = new Map([
  ["reading", "wants to read files"],
  ["editing", "wants to change files"],
  ["command", "wants to run a command"],
  ["web", "wants to look things up online"],
  ["other", "wants to use a tool"],
]);

/** What an agent stopped at a gate wants to do: "wants to run a command". Never the command itself. */
export function gateWords(tool: string | undefined): string {
  return tool === undefined ? "needs your OK" : (GATE_WORDS.get(toolKind(tool)) ?? "wants to use a tool");
}

const ACTION_WORDS: ReadonlyMap<ToolKind, string> = new Map([
  ["reading", "Read files"],
  ["editing", "Change files"],
  ["command", "Run a command"],
  ["web", "Look things up online"],
  ["other", "Use a tool"],
]);

/** The same stop as a short label for a row or a Chat line: "Run a command". Never the command itself. */
export function toolActionWords(tool: string): string {
  return ACTION_WORDS.get(toolKind(tool)) ?? "Use a tool";
}

// ---------- rules ----------

const SIGN_OFF_WORDS: ReadonlyMap<string, string> = new Map([
  ["merge-to-main", "Merge to main"],
  ["add-dependency", "Add a dependency"],
  ["approve-proposal", "Approve a proposal"],
  ["delete-data", "Delete data"],
  ["release", "Publish a release"],
]);

/** A sign-off step in words; one the table does not know reads as its id with spaces. */
export function signOffWords(step: string): string {
  const known = SIGN_OFF_WORDS.get(step);
  if (known !== undefined) return known;
  const words = step.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const MODE_WORDS: ReadonlyMap<PermissionMode, string> = new Map([
  ["default", "Ask first (default)"],
  ["plan", "Plan only"],
  ["acceptEdits", "Accept edits"],
  ["auto", "Auto"],
  ["dontAsk", "Don't ask"],
  ["bypassPermissions", "Bypass permissions"],
]);

export function modeWords(mode: PermissionMode | undefined): string {
  return (mode === undefined ? undefined : MODE_WORDS.get(mode)) ?? "Unknown";
}

/** Tools most agents might reach for; the ones missing from an agent's list show as "Can't use". */
export const COMMON_TOOLS = ["Read", "Edit", "Write", "Bash", "WebSearch", "WebFetch"] as const;

const TOOL_NAMES: ReadonlyMap<string, string> = new Map([
  ["WebSearch", "Web search"],
  ["WebFetch", "Web pages"],
]);
const toolName = (tool: string): string => TOOL_NAMES.get(tool) ?? tool;

export type ChipLevel = "can" | "ask" | "cannot";

export interface PermissionChip {
  readonly level: ChipLevel;
  readonly words: string;
}

/** The card's chips: green "Can use", amber "Needs your OK", red "Can't use", each with words. */
export function permissionChips(harness: Harness | undefined, outsideTool?: string): PermissionChip[] {
  const activeTool = outsideTool ?? harness?.outsideTool;
  // An outside tool keeps its own tool list; the office was not told it, so it never guesses "All tools".
  if (activeTool !== undefined) return [{ level: "can", words: setIn(activeTool) }];
  if (harness === undefined) return [];
  const can: PermissionChip[] =
    harness.tools === "all"
      ? [{ level: "can", words: "All tools (no list set)" }]
      : harness.tools.map((tool) => ({ level: "can", words: toolName(tool) }));
  const ask = harness.signOff.map((step): PermissionChip => ({ level: "ask", words: signOffWords(step) }));
  const tools = harness.tools;
  const cannot =
    tools === "all"
      ? []
      : COMMON_TOOLS.filter((tool) => !tools.includes(tool)).map((tool): PermissionChip => ({
          level: "cannot",
          words: toolName(tool),
        }));
  return [...can, ...ask, ...cannot];
}

// ---------- outside tools ----------

/** "Set in OpenAI Codex (not reported)": a fact the outside tool keeps to itself. */
const setIn = (tool: string): string => `Set in ${tool} (not reported)`;

/** The chip's short text for each outside tool (one row per tool); a tool missing here shows its full name. */
const TOOL_CHIP_TEXT: ReadonlyMap<string, string> = new Map([
  ["OpenAI Codex", "Codex"],
  ["Antigravity", "Antigravity"],
]);

/** The active outside tool for a row: session-level first, falling back to the roster entry's static kind. */
const activeOutsideTool = (row: Pick<HarnessRow, "outsideTool" | "member">): string | undefined =>
  row.outsideTool ?? row.member.harness?.outsideTool;

export interface ToolChip {
  /** What the chip shows, such as "Codex". */
  readonly text: string;
  /** What a screen reader hears, such as "Runs in OpenAI Codex". */
  readonly words: string;
}

/** The name tag's chip for an agent that works through another tool than Claude Code; none for Claude Code. */
export function outsideToolChip(row: Pick<HarnessRow, "outsideTool" | "member">): ToolChip | undefined {
  const tool = activeOutsideTool(row);
  if (tool === undefined) return undefined;
  return { text: TOOL_CHIP_TEXT.get(tool) ?? tool, words: `Runs in ${tool}` };
}

// ---------- the card ----------

const UNKNOWN = "Unknown";
const DEFAULT_MODEL = "Default (set in Claude Code)";
const PROJECT_INSTRUCTIONS = "the project's CLAUDE.md";
const THE_PROJECT_INSTRUCTIONS = "The project's CLAUDE.md";
const NOT_REPORTED = "Not reported";

/** The card's "How it runs" lines, as [label, words] pairs in the order the card shows them. */
export function howItRuns(
  row: HarnessRow,
  titleOf: (agentId: string) => string,
  now: number,
): [string, string][] {
  const { harness } = row.member;
  const kind = runsOn(row);
  // A cloud session has no definition in the office: what it reported is all there is, so a gap says
  // "Not reported" (it didn't tell us) rather than "Unknown" (the office doesn't know its own set-up).
  const reportedOnly = kind === "cloud" && harness === undefined;
  const gap = reportedOnly ? NOT_REPORTED : UNKNOWN;
  const startsWith =
    harness === undefined
      ? reportedOnly
        ? THE_PROJECT_INSTRUCTIONS
        : UNKNOWN
      : harness.definition === undefined
        ? THE_PROJECT_INSTRUCTIONS
        : `${harness.definition} and ${PROJECT_INSTRUCTIONS}`;
  const tool = activeOutsideTool(row);
  // An outside tool reports its own model and set-up; Claude Code's default would be wrong for it.
  const model =
    row.model ??
    (tool !== undefined ? NOT_REPORTED : harness === undefined ? gap : (harness.model ?? DEFAULT_MODEL));
  return [
    ...(tool === undefined ? [] : [["Runs in", tool] as [string, string]]),
    ["Runs on", runsOnWords(row, kind)],
    ...startedFrom(row, kind),
    ...(row.helperOf === undefined ? [] : [["Started by", titleOf(row.helperOf)] as [string, string]]),
    ["Model", model],
    ["Permission mode", row.permissionMode === undefined ? gap : modeWords(row.permissionMode)],
    ["Starts with", tool === undefined ? startsWith : setIn(tool)],
    ["Last heard", row.lastHeardAt === undefined ? "Never" : agoWords(row.lastHeardAt, now)],
  ];
}

// ---------- the desk light ----------

export type Light = "green" | "amber" | "dark";

/** One light per status group, so the light can never disagree with the status. */
export const LIGHTS: ReadonlyMap<StatusGroup, Light> = new Map([
  ["working", "green"],
  ["needs-you", "amber"],
  ["for-you", "dark"],
  ["free", "dark"],
  ["off", "dark"],
]);

export function lightFor(state: WorkState): Light {
  // eslint-disable-next-line security/detect-object-injection -- state is a typed WorkState, a fixed key
  return LIGHTS.get(STATUS[state].group) ?? "dark";
}

// ---------- the Control tower ----------

/** Not heard from for longer than this, an agent is marked "Quiet". */
const QUIET_AFTER_MS = 60 * 60_000;
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/** "2 h ago", "3 days ago": a rough age is enough for a quiet agent. */
function roughAge(ms: number): string {
  if (ms < DAY) return `${String(Math.floor(ms / HOUR))} h ago`;
  const days = Math.floor(ms / DAY);
  return days === 1 ? "1 day ago" : `${String(days)} days ago`;
}

export interface TowerRow {
  readonly runsOn: string;
  readonly model: string;
  readonly mode: string;
  readonly canUse: string;
  readonly needsOk: string;
  /** What it always asks you before doing, one entry each (empty when nothing, or not known). */
  readonly asks: readonly string[];
  /** The tools it can use, one entry each (empty for all tools, an outside tool, or not known). */
  readonly tools: readonly string[];
  readonly lastHeard: string;
  readonly quiet: boolean;
}

/** One Control tower row: the six harness facts, each in words. */
export function towerRow(row: HarnessRow, titleOf: (agentId: string) => string, now: number): TowerRow {
  const facts = new Map(howItRuns(row, titleOf, now));
  const { harness } = row.member;
  const age = row.lastHeardAt === undefined ? undefined : now - row.lastHeardAt;
  const quietFor = age !== undefined && age > QUIET_AFTER_MS ? age : undefined;
  const tool = activeOutsideTool(row);
  return {
    runsOn: facts.get("Runs on") ?? UNKNOWN,
    model: facts.get("Model") ?? UNKNOWN,
    mode: facts.get("Permission mode") ?? UNKNOWN,
    canUse:
      tool !== undefined
        ? setIn(tool)
        : harness === undefined
          ? UNKNOWN
          : harness.tools === "all"
            ? "All tools"
            : harness.tools.map(toolName).join(", "),
    needsOk:
      harness === undefined
        ? UNKNOWN
        : harness.signOff.length === 0
          ? "Nothing"
          : harness.signOff.map(signOffWords).join(", "),
    asks: harness === undefined ? [] : harness.signOff.map(signOffWords),
    tools:
      harness === undefined || tool !== undefined || harness.tools === "all"
        ? []
        : harness.tools.map(toolName),
    lastHeard:
      quietFor === undefined
        ? (facts.get("Last heard") ?? UNKNOWN)
        : `Quiet, last heard ${roughAge(quietFor)}`,
    quiet: quietFor !== undefined,
  };
}

// ---------- gates and hand-offs on the desks ----------

/** A padlock on the desk while the agent waits at a gate for your OK; it goes as soon as the agent moves on. */
export function atGate(row: { readonly state: WorkState }): boolean {
  return row.state === "blocked";
}

export interface HandOff {
  readonly from: string;
  readonly to: string;
}

/** The dotted lines to draw: each helper and the agent that started it, when both have a desk in the office. */
export function handOffs(
  rows: readonly { readonly agentId: string; readonly helperOf?: string | undefined }[],
): HandOff[] {
  const present = new Set(rows.map((r) => r.agentId));
  return rows.flatMap((r) =>
    r.helperOf !== undefined && present.has(r.helperOf) ? [{ from: r.helperOf, to: r.agentId }] : [],
  );
}
