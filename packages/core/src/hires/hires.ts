import { TEAM_DEFAULT_MODEL } from "../models/index.ts";
import type { AgentLook, RosterAgent, Shift } from "../state/index.ts";
import { ACCESSORIES, DESK_ITEMS, HAIR_STYLES, MAX_DESK_ITEMS } from "../team/roster.ts";
import type { Introduction } from "./introduction.ts";

/** What a hired agent is called in the team list. The office reads this only in the hire code (decision 11). */
export const HIRED_KIND = "hired-agent";

/** At most this many agents hired, and requests waiting, at once. */
export const HIRE_LIMITS = { hired: 12, waiting: 5 } as const;

/** "declined" is a tombstone: it tells every computer to forget a waiting request, and may be introduced again. */
export type HireStatus = "pending" | "hired" | "retired" | "declined";

/** One introduction and what the owner decided about it. Retired rows keep the name and look for a re-hire. */
export interface HireRecord {
  readonly agentId: string;
  readonly status: HireStatus;
  /** The name shown in the office: the creator's suggestion, or a free one. */
  readonly name: string;
  readonly introduction: Introduction;
  readonly look?: AgentLook;
  readonly desk?: readonly string[];
  /** The usual daily fun allowance, only when the owner switched it on. */
  readonly funBudget: boolean;
}

const NAME_POOL = [
  "Wren",
  "Juno",
  "Mabel",
  "Theo",
  "Lux",
  "Nova",
  "Pip",
  "Ines",
  "Bram",
  "Cleo",
  "Dax",
  "Elio",
  "Faye",
  "Gus",
  "Hana",
  "Ivo",
  "Jade",
  "Kit",
  "Lena",
  "Milo",
] as const;

/** The creator's name when free, else the next free one from the pool (and `changed` says so). Capitals do not matter. */
export function freeName(
  wanted: string | undefined,
  taken: readonly string[],
): { name: string; changed: boolean } {
  const used = new Set(taken.map((name) => name.toLowerCase()));
  if (wanted !== undefined && !used.has(wanted.toLowerCase())) return { name: wanted, changed: false };
  const fromPool = NAME_POOL.find((name) => !used.has(name.toLowerCase()));
  if (fromPool !== undefined) return { name: fromPool, changed: wanted !== undefined };
  for (let n = 2; ; n += 1) {
    const candidate = `Agent ${String(n)}`;
    if (!used.has(candidate.toLowerCase())) return { name: candidate, changed: wanted !== undefined };
  }
}

export type AdmitResult =
  | { readonly ok: true; readonly record: HireRecord; readonly nameChanged: boolean }
  | { readonly ok: false; readonly reason: "too-many-waiting" | "too-many-hired" | "already-known" };

/**
 * Turns an introduction into a waiting request, or says why not. A hired or let-go agent is never re-introduced
 * (the owner hires again from its card). A second request from a waiting agent replaces the first.
 * `takenNames` are the names of the team and every other hire, so a name is never given twice.
 */
export function admit(
  records: readonly HireRecord[],
  introduction: Introduction,
  takenNames: readonly string[],
): AdmitResult {
  const existing = records.find((r) => r.agentId === introduction.agentId);
  if (existing !== undefined && (existing.status === "hired" || existing.status === "retired"))
    return { ok: false, reason: "already-known" };
  if (existing?.status !== "pending") {
    if (records.filter((r) => r.status === "pending").length >= HIRE_LIMITS.waiting)
      return { ok: false, reason: "too-many-waiting" };
    if (records.filter((r) => r.status === "hired").length >= HIRE_LIMITS.hired)
      return { ok: false, reason: "too-many-hired" };
  }
  const { name, changed } = freeName(introduction.name, takenNames);
  return {
    ok: true,
    nameChanged: changed,
    record: { agentId: introduction.agentId, status: "pending", name, introduction, funBudget: false },
  };
}

const SKINS = ["#f1c9a5", "#e0ac84", "#c68642", "#8d5524", "#ffdbac", "#a1665e"] as const;
const HAIRS = ["#2b1b12", "#5a3825", "#a0522d", "#d9a441", "#1f1f1f", "#7a7a7a"] as const;
const SHIRTS = ["#2f8a5b", "#d1495b", "#3b6ea5", "#edae49", "#7b5ea7", "#00798c"] as const;

/** A small, stable number from an id, so the same agent always gets the same look. */
function hashOf(text: string): number {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return hash;
}

const pick = <T>(list: readonly T[], n: number): T => list[n % list.length] as T;

const sameLook = (a: AgentLook, b: AgentLook): boolean =>
  a.skin === b.skin &&
  a.hair === b.hair &&
  a.style === b.style &&
  a.accessory === b.accessory &&
  a.shirt === b.shirt;

/** A look from the fixed tables, chosen by a hash of the id; it moves along until no existing look matches. */
export function lookFor(agentId: string, existing: readonly AgentLook[]): AgentLook {
  const base = hashOf(agentId);
  for (let step = 0; ; step += 1) {
    const n = base + step;
    const look: AgentLook = {
      skin: pick(SKINS, n),
      hair: pick(HAIRS, n >>> 3),
      style: pick(HAIR_STYLES, n >>> 5),
      accessory: pick(ACCESSORIES, n >>> 7),
      shirt: pick(SHIRTS, n >>> 9),
    };
    if (!existing.some((other) => sameLook(other, look))) return look;
  }
}

/** Desk items from the fixed table, three, chosen by the id. */
export function deskFor(agentId: string): string[] {
  const base = hashOf(agentId);
  return Array.from({ length: MAX_DESK_ITEMS }, (_, i) => pick(DESK_ITEMS, (base >>> (i * 4)) + i));
}

/** Hired agents as the office's own team shape, so everything past this point cannot tell them from the file's. */
export function hiredRosterAgents(
  records: readonly HireRecord[],
  teamDefault: string = TEAM_DEFAULT_MODEL,
  /** Ids of hires that have sent at least one note; every other hire shows as new. */
  reported: ReadonlySet<string> = new Set(),
): RosterAgent[] {
  return records
    .filter((record) => record.status === "hired")
    .map((record): RosterAgent => {
      const { introduction } = record;
      const shifts: Shift[] | undefined = introduction.shifts?.map((shift) => ({
        name: shift.name,
        task: shift.task,
        model:
          shift.model === undefined
            ? {
                id: introduction.model ?? teamDefault,
                source: introduction.model === undefined ? "team-default" : "agent",
              }
            : { id: shift.model, source: "agent" },
      }));
      return {
        id: record.agentId,
        kind: HIRED_KIND,
        scheduled: introduction.runsOn === "scheduled",
        ...(reported.has(record.agentId) ? {} : { newHire: true as const }),
        name: record.name,
        ...(introduction.title !== undefined ? { title: introduction.title } : {}),
        ...(introduction.role !== undefined ? { role: introduction.role } : {}),
        ...(record.look !== undefined ? { look: record.look } : {}),
        desk: record.desk ?? [],
        signOff: introduction.signOff,
        model:
          introduction.model === undefined
            ? { id: teamDefault, source: "team-default" }
            : { id: introduction.model, source: "agent" },
        ...(shifts !== undefined ? { shifts } : {}),
        ...((introduction.area ?? introduction.project) !== undefined
          ? { area: (introduction.area ?? introduction.project) as string }
          : {}),
      };
    });
}
