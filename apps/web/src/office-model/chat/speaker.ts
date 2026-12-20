import {
  extraLookFor,
  extraNameFromId,
  extraRoleLabel,
  type AgentLook,
  type ChatLine,
} from "@parks-and-recs/core";
import { nameOf, nameOrId, type Named } from "../names.ts";
import { roleNameFor, teammateRole } from "../queue.ts";

/** What these helpers need of a teammate's row (the same shape the panel uses). */
type Row = Named & {
  readonly agentId: string;
  readonly member: Face;
  readonly extra?: { readonly skill?: string };
};

/** The face to draw: a row's member, or one rebuilt from an extra's id when they have left. */
export interface Face {
  readonly agentId: string;
  readonly look?: AgentLook;
}

export interface ChatSpeaker {
  /** The personal name; the raw id only for someone the office has never known. */
  readonly name: string;
  /** "Extra Builder" for an extra; nothing for a regular teammate (the panel shows no role beside their name either). */
  readonly role?: string;
  /** Who to draw as the portrait; nothing for someone the office has never known. */
  readonly member?: Face;
  /** The name of who the line is said to, when it says. */
  readonly toName?: string;
}

/** The name of an agent id: their row, else an extra's own name (they may have left), else the id. */
function called(rows: readonly Row[], agentId: string): string {
  const row = rows.find((r) => r.agentId === agentId);
  return row === undefined ? (extraNameFromId(agentId) ?? agentId) : nameOrId(row, agentId);
}

/**
 * Who says a Chat line, worded exactly as the panel words them. An extra who has left the office has no row, so
 * their name and face are rebuilt from their id (core decides both, in one place), and their role from the line.
 */
export function chatSpeaker(line: ChatLine, rows: readonly Row[]): ChatSpeaker {
  const row = rows.find((r) => r.agentId === line.from);
  const toName = line.to === undefined ? undefined : called(rows, line.to);
  const to = toName === undefined ? {} : { toName };
  if (row !== undefined) {
    return {
      name: nameOf(row),
      ...(row.extra === undefined ? {} : { role: teammateRole(row, rows) }),
      member: row.member,
      ...to,
    };
  }
  const name = extraNameFromId(line.from);
  if (name === undefined) return { name: line.from, ...to };
  return {
    name,
    role: extraRoleLabel(line.skill === undefined ? undefined : roleNameFor(line.skill, rows)),
    member: { agentId: line.from, look: extraLookFor(line.from) },
    ...to,
  };
}
