import { ASKED_LINE } from "./asked-line.ts";
import { CLOUD_QUIET_MS } from "./cloud-crew.ts";
import type { SessionState } from "./engine.ts";
import { REPLY_GRACE_MS, WAIT_FOR_OWNER_MS } from "./work-states.ts";

/** A thread that sends nothing for this long lets its teammate go (the same 30 minutes the Cloud crew uses). */
export const SEAT_QUIET_MS = CLOUD_QUIET_MS;

/**
 * When a session stops holding its teammate (free-seat-when-turn-ends). One place decides it; seating only reads it.
 *  - Its session ended: at its last note.
 *  - Its work is over (pull request merged or closed, told by the work layer): at that moment, never later.
 *  - Waiting for the owner: 30 quiet minutes in the cloud, 4 hours on the owner's own computer (the Archive's time).
 *  - A cloud or Antigravity thread (no SessionEnd hook) that gave a plain report, with no question and no helper:
 *    after a short grace.
 *  - Anything else, including a thread that never said it was done: 30 quiet minutes after its last note.
 */
export function seatEnd(session: SessionState): number {
  const quiet = session.lastEventAt + SEAT_QUIET_MS;
  const end = endByState(session, quiet);
  return session.closedAt === undefined ? end : Math.min(end, session.closedAt);
}

function endByState(session: SessionState, quiet: number): number {
  if (session.state === "done") return session.lastEventAt;
  if (session.state === "blocked") {
    return session.runsIn === "cloud" ? quiet : session.lastEventAt + WAIT_FOR_OWNER_MS;
  }
  const noSessionEnd = session.runsIn === "cloud" || session.source === "antigravity_hook";
  const plainReport =
    noSessionEnd &&
    session.state === "replied" &&
    session.statusLine !== ASKED_LINE &&
    (session.helpers ?? []).length === 0;
  return plainReport ? Math.min(quiet, session.lastEventAt + REPLY_GRACE_MS) : quiet;
}
