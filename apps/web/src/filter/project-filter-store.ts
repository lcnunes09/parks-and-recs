const STORAGE_KEY = "parks-and-recs.projects-shown";
/** More projects than anyone has; a longer list is cut, so what is stored never grows without end. */
const MAX_PROJECTS = 50;
const MAX_NAME_LENGTH = 128;

/** The small part of the browser this class needs, so tests can pass fakes (Dependency Inversion). */
export interface ProjectFilterDeps {
  readonly storage: Pick<Storage, "getItem" | "setItem">;
}

const isProject = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= MAX_NAME_LENGTH;

const projectsIn = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter(isProject).slice(0, MAX_PROJECTS) : [];

interface Saved {
  readonly shown: string[];
  readonly known: string[];
}

/**
 * Remembers which projects the Threads panel shows, in this browser only, so a reload keeps your choice (an empty list
 * means every project), together with the projects that existed when you chose. A project that was not there then is
 * new, and shows: an old choice never hides work from a project you had not met. A choice saved before this was
 * remembered reads as knowing nothing, so every project shows. What comes back from storage is untrusted: parsed in
 * a try/catch and every entry checked. Blocked storage just means nothing is remembered.
 */
export class ProjectFilterStore {
  private readonly deps: ProjectFilterDeps;

  constructor(deps: ProjectFilterDeps) {
    this.deps = deps;
  }

  /** The projects you chose to show; empty means every project. */
  read(): string[] {
    return this.load().shown;
  }

  /** The projects that existed when you chose. */
  readKnown(): string[] {
    return this.load().known;
  }

  save(projects: readonly string[], known: readonly string[] = []): void {
    try {
      const saved: Saved = { shown: projects.slice(0, MAX_PROJECTS), known: known.slice(0, MAX_PROJECTS) };
      this.deps.storage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Storage blocked: the choice still works for this visit.
    }
  }

  private load(): Saved {
    try {
      const parsed: unknown = JSON.parse(this.deps.storage.getItem(STORAGE_KEY) ?? "[]");
      // The first form was the list of shown projects alone.
      if (Array.isArray(parsed)) return { shown: projectsIn(parsed), known: [] };
      if (typeof parsed === "object" && parsed !== null) {
        const { shown, known } = parsed as Record<string, unknown>;
        return { shown: projectsIn(shown), known: projectsIn(known) };
      }
      return { shown: [], known: [] };
    } catch {
      return { shown: [], known: [] };
    }
  }
}
