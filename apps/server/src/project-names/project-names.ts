import { checkProjectName, projectLabel, type ProjectAliases, type ProjectNames } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";

export interface ProjectNameDeps {
  readonly book: {
    load(): ProjectNames;
    save(project: string, name: string): void;
    loadAliases?(): ProjectAliases;
    saveAlias?(project: string, shownUnder: string): void;
    loadHidden?(): readonly string[];
    saveHidden?(project: string, hidden: boolean): void;
  };
  readonly bus: EventBus<OfficeMessage>;
  /** The projects the office knows now, by the name it gives them before you rename anything. */
  readonly projects: () => readonly string[];
}

export type HideResult = { readonly ok: true } | { readonly ok: false; readonly reason: "unknown-project" };

export type ShowUnderResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: "invalid" | "unknown-project" };

export type RenameResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: "invalid" | "taken" | "unknown-project" };

/**
 * The names you gave projects (spec: tidy-office-panels, Rename a project). A name is kept only if it is a plain
 * name no other project shows; it is then told to every open window through the bus. Agents' reports never change.
 */
export class ProjectNameSettings {
  private names: ProjectNames;
  private shownUnder: ProjectAliases;
  private hiddenProjects: Set<string>;
  private readonly deps: ProjectNameDeps;

  constructor(deps: ProjectNameDeps) {
    this.deps = deps;
    this.names = deps.book.load();
    this.shownUnder = deps.book.loadAliases?.() ?? {};
    this.hiddenProjects = new Set(deps.book.loadHidden?.() ?? []);
  }

  /** Projects hidden from the main Projects grid (reversible; deletes no events). */
  hidden(): readonly string[] {
    return [...this.hiddenProjects].sort();
  }

  /** Hides or restores a project on the Projects tab, persists it, and notifies every window. */
  setHidden(project: string, hidden: boolean): HideResult {
    const known = this.deps.projects();
    if (!known.includes(project) && !this.hiddenProjects.has(project)) {
      return { ok: false, reason: "unknown-project" };
    }
    const wasHidden = this.hiddenProjects.has(project);
    if (wasHidden === hidden) return { ok: true };
    if (hidden) this.hiddenProjects.add(project);
    else this.hiddenProjects.delete(project);
    this.deps.book.saveHidden?.(project, hidden);
    this.deps.bus.publish({ kind: "project_hidden_changed", hidden: this.hidden() });
    return { ok: true };
  }

  /** Which project each project is shown under (the owner's "Show under" choices). */
  aliases(): ProjectAliases {
    return this.shownUnder;
  }

  /**
   * Show a project under another project's name, or undo it (empty target). Both projects must be known, a project is
   * never shown under itself, and a choice that would make a chain or a loop is refused, so no project is ever lost.
   * Nothing the agents report changes.
   */
  showUnder(project: string, target: string): ShowUnderResult {
    const known = this.deps.projects();
    if (!known.includes(project)) return { ok: false, reason: "unknown-project" };
    const { [project]: before, ...rest } = this.shownUnder;
    if (target === "") {
      if (before === undefined) return { ok: true };
      this.apply(rest, project, "");
      return { ok: true };
    }
    if (!known.includes(target)) return { ok: false, reason: "unknown-project" };
    if (target === project) return { ok: false, reason: "invalid" };
    const targets = new Set(Object.values(rest));
    if (Object.hasOwn(rest, target) || targets.has(project)) return { ok: false, reason: "invalid" };
    if (before === target) return { ok: true };
    this.apply({ ...rest, [project]: target }, project, target);
    return { ok: true };
  }

  private apply(next: ProjectAliases, project: string, target: string): void {
    this.shownUnder = next;
    this.deps.book.saveAlias?.(project, target);
    this.deps.bus.publish({ kind: "project_aliases_changed", aliases: next });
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
