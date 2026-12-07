import { checkProjectName, projectLabel, type ProjectNames } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";

export interface ProjectNameDeps {
  readonly book: { load(): ProjectNames; save(project: string, name: string): void };
  readonly bus: EventBus<OfficeMessage>;
  /** The projects the office knows now, by the name it gives them before you rename anything. */
  readonly projects: () => readonly string[];
}

export type RenameResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: "invalid" | "taken" | "unknown-project" };

/**
 * The names you gave projects (spec: tidy-office-panels, Rename a project). A name is kept only if it is a plain
 * name no other project shows; it is then told to every open window through the bus. Agents' reports never change.
 */
export class ProjectNameSettings {
  private names: ProjectNames;
  private readonly deps: ProjectNameDeps;

  constructor(deps: ProjectNameDeps) {
    this.deps = deps;
    this.names = deps.book.load();
  }

  view(): ProjectNames {
    return this.names;
  }

  rename(project: string, input: string): RenameResult {
    const known = this.deps.projects();
    if (!known.includes(project)) return { ok: false, reason: "unknown-project" };
    const others = known.filter((other) => other !== project).map((other) => projectLabel(other, this.names));
    const checked = checkProjectName(input, others);
    if (!checked.ok) return checked;

    const { [project]: before, ...rest } = this.names;
    const next: ProjectNames = checked.name === "" ? rest : { ...rest, [project]: checked.name };
    if ((before ?? "") === checked.name) return { ok: true };
    this.names = next;
    this.deps.book.save(project, checked.name);
    this.deps.bus.publish({ kind: "project_names_changed", names: next });
    return { ok: true };
  }
}
