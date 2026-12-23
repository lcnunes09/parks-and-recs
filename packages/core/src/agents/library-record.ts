import { z } from "zod";
import {
  AGENT_SLUG,
  checkLine,
  checkModel,
  checkTools,
  cleanRules,
  LIBRARY_LIMITS,
  type DefinitionError,
} from "./definition.ts";

/** Address words the shared address uses itself, so no agent may take them. */
export const RESERVED_SLUGS: readonly string[] = ["index", "address"];

/** The name and short line are shown in a list whose columns are split by a bar, so they may not hold one. */
export function checkIndexText(field: string, text: string): DefinitionError | undefined {
  return text.includes("|") ? { field, reason: "Leave out the | sign." } : undefined;
}

/** What the relay keeps for one shared agent. Plain data; every part is checked on the way in. */
export interface LibraryRecord {
  readonly slug: string;
  readonly name: string;
  readonly short: string;
  readonly description: string;
  readonly rules: string;
  readonly version: number;
  readonly changedAt: number;
  readonly shared: boolean;
  readonly projects: readonly string[];
  readonly model: string | undefined;
  readonly tools: readonly string[];
}

export type LibraryRecordResult =
  | { readonly ok: true; readonly record: LibraryRecord }
  | { readonly ok: false; readonly errors: readonly DefinitionError[] };

// Plain z.object drops anything it does not know.
const shape = z.object({
  slug: z.string(),
  name: z.string(),
  short: z.string(),
  description: z.string(),
  rules: z.string(),
  version: z.number().int().min(1).max(LIBRARY_LIMITS.maxVersion),
  changedAt: z.number().int().min(0),
  shared: z.boolean(),
  projects: z.array(z.string()).default([]),
  model: z.string().optional(),
  tools: z.array(z.string()).default([]),
});

/** The one door for a library record that arrives from a computer. Words are checked again here, not trusted. */
export function parseLibraryRecord(raw: unknown): LibraryRecordResult {
  const parsed = shape.safeParse(raw);
  if (!parsed.success) return { ok: false, errors: [{ field: "", reason: "Not an agent." }] };
  const r = parsed.data;
  const errors: DefinitionError[] = [];
  if (!AGENT_SLUG.test(r.slug) || RESERVED_SLUGS.includes(r.slug))
    errors.push({ field: "slug", reason: "Use lower-case letters, digits and dashes." });
  for (const [field, value] of [
    ["name", r.name],
    ["short", r.short],
  ] as const) {
    const error = checkIndexText(field, value);
    if (error) errors.push(error);
  }
  for (const [field, value, max] of [
    ["name", r.name, LIBRARY_LIMITS.name],
    ["short", r.short, LIBRARY_LIMITS.short],
    ["description", r.description, LIBRARY_LIMITS.description],
  ] as const) {
    const error = checkLine(field, value, max);
    if (error) errors.push(error);
  }
  const rules = cleanRules(r.rules);
  if (rules.error) errors.push(rules.error);
  if (
    r.projects.length > LIBRARY_LIMITS.projects ||
    r.projects.some((p) => checkLine("projects", p, LIBRARY_LIMITS.projectName) !== undefined)
  )
    errors.push({ field: "projects", reason: "Up to 20 plain project names." });
  const modelError = r.model === undefined ? undefined : checkModel(r.model);
  if (modelError) errors.push(modelError);
  const toolsError = checkTools(r.tools);
  if (toolsError) errors.push(toolsError);
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    record: {
      slug: r.slug,
      name: r.name,
      short: r.short,
      description: r.description,
      rules: rules.text,
      version: r.version,
      changedAt: r.changedAt,
      shared: r.shared,
      projects: r.projects,
      model: r.model,
      tools: r.tools,
    },
  };
}

/** The shared address serves rules as plain text with the version on the first line. */
export function plainRulesText(agent: { version: number; rules: string }): string {
  return `version: ${String(agent.version)}\n\n${agent.rules}\n`;
}
