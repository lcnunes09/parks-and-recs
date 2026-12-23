/** The few things about a session that say where it came from. Nothing a thread said is here. */
export interface SessionSource {
  readonly project: string;
  readonly runsIn?: string;
  readonly cloudEnv?: string;
  readonly lastEventAt: number;
  /** The project name the thread stated about itself (report-project-name-for-every-thread); only whether one exists is used. */
  readonly statedProject?: string;
  /** True for a project's own chat, which is not a work thread. */
  readonly chat?: boolean;
}

export interface CloudSources {
  /** Each environment's last news, rounded down to the minute so seconds of chatter are never news. */
  readonly environmentLastHeard: Readonly<Record<string, number>>;
  readonly seenEnvironments: readonly string[];
  /** Projects with a cloud thread, once each. */
  readonly cloudProjects: readonly string[];
  /** The cloud projects with a thread that stated its own project name, so the rules block is in place there. */
  readonly cloudProjectsStatingName: readonly string[];
}

const MINUTE_MS = 60_000;

/** What the sessions the office has heard from say about cloud environments and cloud projects. */
export function cloudSourcesFrom(sessions: Iterable<SessionSource>): CloudSources {
  // A Map, so an environment named "__proto__" is only ever a key.
  const heard = new Map<string, number>();
  const projects = new Set<string>();
  const stating = new Set<string>();
  for (const session of sessions) {
    if (session.runsIn !== "cloud") continue;
    projects.add(session.project);
    if (session.statedProject !== undefined) stating.add(session.project);
    if (session.cloudEnv === undefined) continue;
    const at = Math.floor(session.lastEventAt / MINUTE_MS) * MINUTE_MS;
    heard.set(session.cloudEnv, Math.max(heard.get(session.cloudEnv) ?? 0, at));
  }
  // Own properties defined one by one, so a name like "__proto__" is a plain key and never reaches the prototype.
  const environmentLastHeard: Record<string, number> = {};
  for (const [name, at] of heard) {
    Object.defineProperty(environmentLastHeard, name, {
      value: at,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return {
    environmentLastHeard,
    seenEnvironments: [...heard.keys()].sort(),
    cloudProjects: [...projects].sort(),
    cloudProjectsStatingName: [...stating].sort(),
  };
}
