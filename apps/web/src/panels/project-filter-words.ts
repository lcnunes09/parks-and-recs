/** A project the Threads panel lists: its id and the name you gave it. */
export interface ProjectChoice {
  readonly project: string;
  readonly name: string;
}

/**
 * What the project filter says it is showing: "All projects", the one project's name, or "N projects". One
 * function so the panel's pill and Chat's note can never word it differently.
 */
export function projectFilterWords(chosen: readonly string[], groups: readonly ProjectChoice[]): string {
  if (chosen.length === 0 || chosen.length === groups.length) return "All projects";
  if (chosen.length === 1) return groups.find((g) => g.project === chosen[0])?.name ?? "1 project";
  return `${String(chosen.length)} projects`;
}
