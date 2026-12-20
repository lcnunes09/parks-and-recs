import { CLOUD_QUIET_MS } from "../state/cloud-crew.ts";
import type { SessionSource } from "./cloud-sources.ts";

/** The look back: cloud threads heard from in this long count as "heard". */
export const HEARING_WINDOW_MS = 60 * 60_000;
/** More projects than anyone has; a longer list is cut so what is sent never grows without end. */
const MAX_PROJECTS = 20;

/** One project's cloud threads heard in the last hour, and how many of them the office does not draw. */
export interface ProjectHearing {
  readonly project: string;
  readonly heard: number;
  readonly hidden: number;
}

/** A project with cloud threads heard before, none in the last hour, and when the newest was heard. */
export interface SilentProject {
  readonly project: string;
  readonly lastHeardAt: number;
}

/**
 * What the office heard from cloud threads in the last hour (find-why-threads-hide). A closed list of reasons a
 * heard thread is not drawn by the office itself; the project choice in the browser is added by the page.
 */
export interface CloudHearing {
  readonly heard: number;
  /** Heard but not drawn, by reason: gone quiet for 30 minutes, or a project's own chat (not a thread). */
  readonly hidden: { readonly quiet: number; readonly chat: number };
  readonly projects: readonly ProjectHearing[];
  /** Projects whose cloud threads were heard before but not in the last hour, so a quiet project is never silent. */
  readonly silent: readonly SilentProject[];
}

/**
 * Counts, never words: each cloud thread heard in the last hour once, under its project, with the one reason the
 * office does not draw it, if any. The chat comes before quiet, so a thread is only ever counted once.
 */
export function cloudHearing(
  sessions: Iterable<SessionSource & { readonly chat?: boolean }>,
  now: number,
): CloudHearing {
  const perProject = new Map<string, { heard: number; hidden: number }>();
  const newest = new Map<string, number>();
  let heard = 0;
  let quiet = 0;
  let chat = 0;
  for (const session of sessions) {
    if (session.runsIn !== "cloud") continue;
    // Rounded down to the minute, so seconds of chatter are never news.
    newest.set(session.project, Math.max(newest.get(session.project) ?? 0, session.lastEventAt));
    if (now - session.lastEventAt >= HEARING_WINDOW_MS) continue;
    heard += 1;
    const entry = perProject.get(session.project) ?? { heard: 0, hidden: 0 };
    entry.heard += 1;
    if (session.chat === true) {
      chat += 1;
      entry.hidden += 1;
    } else if (now - session.lastEventAt >= CLOUD_QUIET_MS) {
      quiet += 1;
      entry.hidden += 1;
    }
    perProject.set(session.project, entry);
  }
  const projects = [...perProject]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, MAX_PROJECTS)
    .map(([project, counts]) => ({ project, ...counts }));
  const silent = [...newest]
    .filter(([project, at]) => !perProject.has(project) && now - at >= HEARING_WINDOW_MS)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, MAX_PROJECTS)
    .map(([project, at]) => ({ project, lastHeardAt: Math.floor(at / 60_000) * 60_000 }));
  return { heard, hidden: { quiet, chat }, projects, silent };
}
