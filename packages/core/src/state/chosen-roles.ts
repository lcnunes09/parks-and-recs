import { roleOfKey } from "../work/thread-role.ts";
import type { EngineState, SessionState } from "./engine.ts";

/**
 * The engine's sessions with the roles the owner chose for threads that named none (seat-threads-by-role). The
 * choice is a role key from the closed list, never free text, and it never replaces a role the thread named itself.
 * Pure: the same notes and choices give the same seats.
 */
export function withChosenRoles(engine: EngineState, choices: ReadonlyMap<string, string>): EngineState {
  if (choices.size === 0) return engine;
  const sessions = new Map<string, SessionState>();
  for (const [key, session] of engine.sessions) {
    const role = session.role === undefined ? roleOfKey(choices.get(session.sessionId)) : undefined;
    if (role === undefined) {
      sessions.set(key, session);
      continue;
    }
    const { roleMissing: _missing, ...rest } = session;
    sessions.set(key, { ...rest, role });
  }
  return { ...engine, sessions };
}
