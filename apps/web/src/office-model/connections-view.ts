import { MAX_FIX_TEXT_LENGTH } from "@parks-and-recs/core";
import type {
  CloudHearing,
  ConnectionReason,
  ConnectionRow,
  ConnectionState,
  Connections,
} from "@parks-and-recs/core";

const KINDS: readonly ConnectionRow["kind"][] = [
  "computer-app",
  "project",
  "cloud-environment",
  "cloud-project",
];
const STATES: readonly ConnectionState[] = [
  "connected",
  "not-connected",
  "never-heard",
  "silent",
  "not-on-list",
];
const REASONS: readonly ConnectionReason[] = [
  "app-not-connected",
  "never-reported",
  "hooks-off-in-project",
  "environment-never-heard",
  "environment-silent",
  "windows-no-folder",
];

const RULES: readonly NonNullable<ConnectionRow["rules"]>[] = ["behind", "current", "unknown"];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length <= max;

function parseRow(value: unknown): ConnectionRow | undefined {
  if (!isObject(value)) return undefined;
  const { kind, label, state, reason, lastHeard, fix, note, canAdd, rules } = value;
  if (!KINDS.some((k) => k === kind) || !STATES.some((s) => s === state)) return undefined;
  if (!isText(label, 200)) return undefined;
  if (reason !== undefined && !REASONS.some((r) => r === reason)) return undefined;
  if (lastHeard !== undefined && (typeof lastHeard !== "number" || !Number.isFinite(lastHeard)))
    return undefined;
  if (note !== undefined && !isText(note, 400)) return undefined;
  if (canAdd !== undefined && canAdd !== true) return undefined;
  if (rules !== undefined && !RULES.some((r) => r === rules)) return undefined;
  if (
    fix !== undefined &&
    !(isObject(fix) && isText(fix.where, 200) && isText(fix.text, MAX_FIX_TEXT_LENGTH))
  )
    return undefined;
  // Rebuilt field by field so nothing extra from the wire is carried into the page.
  return {
    kind: kind as ConnectionRow["kind"],
    label,
    state: state as ConnectionState,
    ...(reason === undefined ? {} : { reason: reason as ConnectionReason }),
    ...(lastHeard === undefined ? {} : { lastHeard }),
    ...(isObject(fix) ? { fix: { where: fix.where as string, text: fix.text as string } } : {}),
    ...(note === undefined ? {} : { note }),
    ...(canAdd === true ? { canAdd: true as const } : {}),
    ...(rules === undefined ? {} : { rules: rules as NonNullable<ConnectionRow["rules"]> }),
  };
}

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 1_000_000;

/** The counts of cloud threads heard in the last hour, rebuilt field by field; anything odd means "no counts". */
function parseHearing(value: unknown): CloudHearing | undefined {
  if (!isObject(value) || !isCount(value.heard) || !isObject(value.hidden)) return undefined;
  const { quiet, chat } = value.hidden;
  if (!isCount(quiet) || !isCount(chat)) return undefined;
  if (!Array.isArray(value.projects) || value.projects.length > 20) return undefined;
  const projects: CloudHearing["projects"][number][] = [];
  for (const entry of value.projects as unknown[]) {
    if (!isObject(entry) || !isText(entry.project, 128) || !isCount(entry.heard) || !isCount(entry.hidden))
      return undefined;
    projects.push({ project: entry.project, heard: entry.heard, hidden: entry.hidden });
  }
  if (!Array.isArray(value.silent) || value.silent.length > 20) return undefined;
  const silent: CloudHearing["silent"][number][] = [];
  for (const entry of value.silent as unknown[]) {
    if (
      !isObject(entry) ||
      !isText(entry.project, 128) ||
      typeof entry.lastHeardAt !== "number" ||
      !Number.isFinite(entry.lastHeardAt)
    )
      return undefined;
    silent.push({ project: entry.project, lastHeardAt: entry.lastHeardAt });
  }
  return { heard: value.heard, hidden: { quiet, chat }, projects, silent };
}

/** The Connections card's rows as the office sends them, or nothing when they are not that shape. */
export function parseConnections(value: unknown): Connections | undefined {
  if (!isObject(value) || !Array.isArray(value.rows) || value.rows.length > 200) return undefined;
  const { notConnectedCount, everythingConnected, footnote } = value;
  if (typeof notConnectedCount !== "number" || !Number.isInteger(notConnectedCount) || notConnectedCount < 0)
    return undefined;
  if (typeof everythingConnected !== "boolean" || !isText(footnote, 400)) return undefined;
  const rows = value.rows.map(parseRow);
  if (rows.some((row) => row === undefined)) return undefined;
  const hearing = parseHearing(value.hearing);
  // Names of projects that still need the rules: plain short words only, so nothing odd reaches the page.
  const rulesBehind = Array.isArray(value.rulesBehind)
    ? (value.rulesBehind as unknown[]).filter((name): name is string => isText(name, 200)).slice(0, 50)
    : [];
  return {
    rows: rows as ConnectionRow[],
    rulesBehind,
    notConnectedCount,
    everythingConnected,
    footnote,
    ...(hearing === undefined ? {} : { hearing }),
    ...(value.thisComputer === "checking" || value.thisComputer === "unreadable"
      ? { thisComputer: value.thisComputer }
      : {}),
  };
}
