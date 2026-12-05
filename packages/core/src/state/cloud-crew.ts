import type { SessionState } from "./engine.ts";

/** Cloud sessions report as `cloud:<short session id>` (Cloud crew design, "The Cloud crew in the room"). */
export const CLOUD_CREW_PREFIX = "cloud:";
/** How many Cloud crew desks the room has. */
export const CLOUD_CREW_SEATS = 6;
/** A cloud session quiet for this long leaves its desk. */
export const CLOUD_QUIET_MS = 30 * 60_000;
/** After this long the office forgets a cloud session altogether, so the list stays short. */
export const CLOUD_FORGET_MS = 24 * 60 * 60_000;

export function isCloudCrew(agentId: string): boolean {
  return agentId.startsWith(CLOUD_CREW_PREFIX);
}

export interface CloudCrewMember {
  readonly agentId: string;
  readonly sessions: readonly SessionState[];
  /** True when the member has a desk right now; false once it has gone quiet or lost its desk. */
  readonly atDesk: boolean;
  /** When the member's latest note arrived. */
  readonly lastEventAt: number;
}

/**
 * Who is in the Cloud crew right now, in the order they first arrived so desks do not shuffle. Members quiet for
 * 30 minutes, or beyond the six most recently active, are kept (marked away) until they are a day old, so a
 * window can see them leave.
 */
export function cloudCrewFrom(
  sessionsByAgent: ReadonlyMap<string, readonly SessionState[]>,
  nowMs: number,
): CloudCrewMember[] {
  const members: (CloudCrewMember & { firstSeen: number })[] = [];
  for (const [agentId, sessions] of sessionsByAgent) {
    if (!isCloudCrew(agentId) || sessions.length === 0) continue;
    const lastEventAt = Math.max(...sessions.map((s) => s.lastEventAt));
    if (nowMs - lastEventAt >= CLOUD_FORGET_MS) continue;
    const firstSeen = Math.min(...sessions.map((s) => s.sessionSince));
    members.push({ agentId, sessions, atDesk: nowMs - lastEventAt < CLOUD_QUIET_MS, lastEventAt, firstSeen });
  }

  const seated = new Set(
    members
      .filter((m) => m.atDesk)
      .sort((a, b) => b.lastEventAt - a.lastEventAt || a.agentId.localeCompare(b.agentId))
      .slice(0, CLOUD_CREW_SEATS)
      .map((m) => m.agentId),
  );
  return members
    .sort((a, b) => a.firstSeen - b.firstSeen || a.agentId.localeCompare(b.agentId))
    .map(({ firstSeen: _firstSeen, ...m }) => ({ ...m, atDesk: seated.has(m.agentId) }));
}
