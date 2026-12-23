import { extraRoleLabel, ROLE_NAMES, type WaitingThread } from "@parks-and-recs/core";
import { roleOf, type Named } from "./names.ts";

/** What these helpers need of a teammate's row: its id and names, and the role it was hired for, if an extra. */
interface Who extends Named {
  readonly agentId: string;
  readonly extra?: { readonly skill?: string };
}

const MINUTE = 60_000;

/** A role's name when no one on the team holds it ("release-keeper" as "Release keeper"). */
const plainRole = (skill: string): string => {
  const words = skill.replaceAll("-", " ");
  return ROLE_NAMES.get(skill) ?? words.charAt(0).toUpperCase() + words.slice(1);
};

/** A role's name: its teammate's job title when they are on the team, else the role id in plain words. */
export function roleNameFor(skill: string, rows: readonly (Named & { readonly agentId: string })[]): string {
  const holder = rows.find((row) => row.agentId === skill);
  return holder === undefined ? plainRole(skill) : (roleOf(holder) ?? holder.title);
}

/** A teammate's role in small print: the job, or "Extra Builder" for a hired extra (one wording, from core). */
export function teammateRole(row: Who, rows: readonly Who[]): string {
  const skill = row.extra?.skill;
  if (row.extra === undefined) return roleOf(row) ?? row.title;
  return extraRoleLabel(skill === undefined ? undefined : roleNameFor(skill, rows));
}

/**
 * An extra teammate's role line in the card header: "Extra · Builder", with the role named as the team names it
 * (a custom job title is respected when the rows are given). Codex and other outside tools are not extras in this
 * sense (they carry their own chip), so they get nothing here and keep their usual line.
 */
export function extraRoleLine(
  row: Who & { readonly member: { readonly kind?: string } },
  rows: readonly Who[] = [],
): string | undefined {
  if (row.extra === undefined || row.member.kind !== "extra") return undefined;
  // The same words as teammateRole ("Extra Builder"), with the role set off by a dot for the header.
  const words = teammateRole(row, rows);
  const role = extraRoleLabel(undefined) === words ? "role not known" : words.replace(/^Extra /, "");
  return `Extra · ${role}`;
}

const ORDINALS: ReadonlyMap<number, string> = new Map([
  [2, "2nd"],
  [3, "3rd"],
]);

/** How long a thread has waited: "under a minute", "14 min", "2 h 5 min". */
function waitedWords(since: number, now: number): string {
  const minutes = Math.floor((now - since) / MINUTE);
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `${String(minutes)} min`;
  const rest = minutes % 60;
  return rest === 0
    ? `${String(Math.floor(minutes / 60))} h`
    : `${String(Math.floor(minutes / 60))} h ${String(rest)} min`;
}

/** What a thread in line says: "Waiting 14 min for a Builder · first in line". `position` counts from 1. */
export function inLineWords(
  thread: Pick<WaitingThread, "skill" | "since">,
  position: number,
  now: number,
  rows: readonly (Named & { readonly agentId: string })[],
): string {
  const place = position === 1 ? "first" : (ORDINALS.get(position) ?? `${String(position)}th`);
  return `Waiting ${waitedWords(thread.since, now)} for a ${roleNameFor(thread.skill, rows)} · ${place} in line`;
}

/** The line above the Teammates view: "9 teammates · 1 extra · 1 waiting in line" (nothing is said of a zero). */
export function countLine(teammates: number, extras: number, inLine: number): string {
  const parts = [`${String(teammates)} ${teammates === 1 ? "teammate" : "teammates"}`];
  if (extras > 0) parts.push(`${String(extras)} ${extras === 1 ? "extra" : "extras"}`);
  if (inLine > 0) parts.push(`${String(inLine)} waiting in line`);
  return parts.join(" · ");
}
