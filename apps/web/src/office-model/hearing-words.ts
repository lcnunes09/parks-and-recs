import { projectLabel, type CloudHearing } from "@parks-and-recs/core";

/** The projects your choice in the Threads panel is hiding right now, and how many threads sit in them. */
export interface HiddenByChoice {
  /** The names of the projects left out of the filter. */
  readonly projects: readonly string[];
  readonly threads: number;
}

const plural = (count: number, word: string): string => `${String(count)} ${word}${count === 1 ? "" : "s"}`;

/**
 * The quiet line in the Control tower (find-why-threads-hide): how many cloud threads from which projects the office
 * heard in the last hour, and how many of them are not drawn, with the reason. Counts and project names only.
 */
export function hearingWords(
  hearing: CloudHearing,
  names: Readonly<Record<string, string>>,
  hiddenByChoice: HiddenByChoice,
): { readonly heard: string; readonly hidden?: string } {
  const heard =
    hearing.heard === 0
      ? "In the last hour the office heard no cloud threads."
      : `In the last hour the office heard ${plural(hearing.heard, "cloud thread")}: ${hearing.projects
          .map((p) => `${projectLabel(p.project, names)} ${String(p.heard)}`)
          .join(", ")}.`;
  const reasons = [
    ...(hearing.hidden.quiet > 0 ? [`${String(hearing.hidden.quiet)} quiet for 30 minutes or more`] : []),
    ...(hearing.hidden.chat > 0 ? [`${String(hearing.hidden.chat)} project chat`] : []),
    ...(hiddenByChoice.threads > 0
      ? [
          `${String(hiddenByChoice.threads)} hidden by your project choice (${hiddenByChoice.projects.join(", ")})`,
        ]
      : []),
  ];
  return reasons.length === 0 ? { heard } : { heard, hidden: `Not drawn: ${reasons.join(", ")}.` };
}
