import type { EngineState } from "./engine.ts";

/**
 * The engine's sessions with the moment each thread's work was over, when the work layer knows it (its pull request
 * merged or closed). Seating reads this to let the seat go at once. A thread with no entry is untouched, so a missing
 * fact keeps today's quiet rule (fails closed). Pure: the same notes and facts give the same seats.
 */
export function withSeatClosures(engine: EngineState, closures: ReadonlyMap<string, number>): EngineState {
  if (closures.size === 0) return engine;
  const sessions = new Map(engine.sessions);
  for (const [key, session] of engine.sessions) {
    const closedAt = closures.get(session.sessionId);
    if (closedAt !== undefined) sessions.set(key, { ...session, closedAt });
  }
  return { ...engine, sessions };
}
