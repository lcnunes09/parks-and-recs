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

/**
 * Remembers which projects the Threads panel shows, in this browser only, so a reload keeps your choice (an empty list
 * means every project). What comes back from storage is untrusted: parsed in a try/catch and every entry checked.
 * Blocked storage just means nothing is remembered.
 */
export class ProjectFilterStore {
  private readonly deps: ProjectFilterDeps;

  constructor(deps: ProjectFilterDeps) {
    this.deps = deps;
  }

  read(): string[] {
    try {
      const parsed: unknown = JSON.parse(this.deps.storage.getItem(STORAGE_KEY) ?? "[]");
      return Array.isArray(parsed) ? parsed.filter(isProject).slice(0, MAX_PROJECTS) : [];
    } catch {
      return [];
    }
  }

  save(projects: readonly string[]): void {
    try {
      this.deps.storage.setItem(STORAGE_KEY, JSON.stringify(projects.slice(0, MAX_PROJECTS)));
    } catch {
      // Storage blocked: the choice still works for this visit.
    }
  }
}
