import type { EngineState } from "./engine.ts";

/** How long the office remembers a project nobody has touched: 30 days. */
export const PROJECT_MEMORY_MS = 30 * 24 * 60 * 60_000;

/** A project the office has heard of, and when its latest note arrived. */
export interface HeardProject {
  readonly name: string;
  readonly lastNoteAt: number;
}

/**
 * Every project with a note in the last 30 days, newest first (ties by name, so the order is stable). It reads the
 * sessions the engine already rebuilds from the office's history, so nothing new is stored, and it counts every
 * session, not only each agent's latest, so a project one agent left a while ago is still listed.
 */
export function projectsHeard(engine: EngineState, now: number): HeardProject[] {
  const latest = new Map<string, number>();
  for (const session of engine.sessions.values()) {
    if (now - session.lastEventAt >= PROJECT_MEMORY_MS) continue;
    latest.set(session.project, Math.max(latest.get(session.project) ?? 0, session.lastEventAt));
  }
  return [...latest]
    .map(([name, lastNoteAt]) => ({ name, lastNoteAt }))
    .sort((a, b) => b.lastNoteAt - a.lastNoteAt || a.name.localeCompare(b.name));
}
