import { parse } from "yaml";
import { z } from "zod";
import { TEAM_DEFAULT_MODEL } from "../models/index.ts";
import { outsideToolOf } from "./outside-tools.ts";
import type { AgentLook, ModelChoice, RosterAgent, Shift } from "../state/index.ts";
import { definitionFile, harnessFor, MODEL_NAME, type Harness } from "./harness.ts";

/** Lookup tables the office can draw. A new hairstyle or desk item is one new entry (Open/Closed). */
export const HAIR_STYLES = ["short", "long", "bun", "pony", "afro"] as const;
export const ACCESSORIES = ["none", "glasses", "headphones", "beanie"] as const;
export const DESK_ITEMS = [
  "mug",
  "plant",
  "cactus",
  "photo",
  "frame",
  "books",
  "lamp",
  "figure",
  "palette",
  "flag",
] as const;
export const MAX_DESK_ITEMS = 3;

const SCHEDULED_KIND = "scheduled-task-group";
// Plain hex colours only: they end up in the page's drawing code, so nothing else may get through.
const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const oneLine = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[^\n\r<>]*$/);

/** A model id such as "claude-sonnet-5-5": a plain name, never anything that could be a command or markup. */
const modelName = z.string().regex(MODEL_NAME);

const shiftSchema = z.object({
  name: oneLine(60),
  task: oneLine(120),
  model: modelName.optional(),
});

const agentSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  kind: z
    .string()
    .regex(/^[a-z-]{1,40}$/)
    .default("claude-code-subagent"),
  /** The agent's personal name, such as "Leo". */
  name: oneLine(40).optional(),
  title: oneLine(40).optional(),
  role: oneLine(80).optional(),
  look: z
    .object({
      skin: colour.optional(),
      hair: colour.optional(),
      style: z.enum(HAIR_STYLES).optional(),
      accessory: z.enum(ACCESSORIES).optional(),
      shirt: colour.optional(),
    })
    .strict()
    .optional(),
  desk: z.array(z.enum(DESK_ITEMS)).max(MAX_DESK_ITEMS).optional(),
  // Read as text only; harness.ts decides whether the path is one the office may open.
  definition: oneLine(200).optional(),
  sign_off: z
    .array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/))
    .max(20)
    .default([]),
  model: modelName.optional(),
  shifts: z.array(shiftSchema).max(20).optional(),
  area: oneLine(40).optional(),
});
type AgentEntry = z.infer<typeof agentSchema>;

/** Field names in error messages, so the owner knows which line to fix. */
function problemWith(error: z.ZodError): string {
  const fields = error.issues[0]?.path.filter((part) => typeof part === "string") ?? [];
  return fields.length === 0 ? "an entry" : `"${fields.join(".")}"`;
}

/** The roster's own model for an agent or shift, else the team default. */
const choose = (own: string | undefined, teamDefault: string): ModelChoice =>
  own === undefined ? { id: teamDefault, source: "team-default" } : { id: own, source: "agent" };

function toAgent(entry: AgentEntry, teamDefault: string): RosterAgent & { readonly desk: readonly string[] } {
  const shifts: Shift[] | undefined = entry.shifts?.map((shift) => ({
    name: shift.name,
    task: shift.task,
    model: choose(shift.model, teamDefault),
  }));
  return {
    id: entry.id,
    kind: entry.kind,
    scheduled: entry.kind === SCHEDULED_KIND,
    desk: entry.desk ?? [],
    signOff: entry.sign_off,
    ...(entry.definition !== undefined ? { definition: entry.definition } : {}),
    ...(entry.name !== undefined ? { name: entry.name } : {}),
    ...(entry.title !== undefined ? { title: entry.title } : {}),
    ...(entry.role !== undefined ? { role: entry.role } : {}),
    ...(entry.look !== undefined ? { look: entry.look as AgentLook } : {}),
    // An outside tool reports its own model; the team default is the Claude team's.
    ...(outsideToolOf(entry.kind) === undefined ? { model: choose(entry.model, teamDefault) } : {}),
    ...(shifts !== undefined ? { shifts } : {}),
    ...(entry.area !== undefined ? { area: entry.area } : {}),
  };
}

/** The roster's `defaults.model`, or Sonnet 5.5 when it sets none. */
function teamDefaultOf(document: unknown): string {
  const value: unknown = (document as { defaults?: { model?: unknown } } | null)?.defaults?.model;
  if (value === undefined) return TEAM_DEFAULT_MODEL;
  if (typeof value !== "string" || !MODEL_NAME.test(value)) {
    throw new Error('The roster\'s default model is not a plain model name, such as "claude-sonnet-5-5".');
  }
  return value;
}

/**
 * Reads `team/roster.yaml`. Only the fields the office uses are checked; other fields (such as scope) are left
 * for the tools that own them. Any problem stops the office with a clear
 * message rather than drawing a half-broken team.
 */
export function parseRoster(text: string): (RosterAgent & { readonly desk: readonly string[] })[] {
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    throw new Error("The roster is not valid YAML. Check team/roster.yaml for a typo.");
  }
  const raw: unknown = (document as { agents?: unknown } | null)?.agents;
  if (!Array.isArray(raw) || raw.length === 0) throw new Error("The roster has no agents.");
  const teamDefault = teamDefaultOf(document);

  const seen = new Set<string>();
  return raw.map((item: unknown, index) => {
    const result = agentSchema.safeParse(item);
    if (!result.success) {
      throw new Error(
        `The roster has a problem with ${problemWith(result.error)} in agent ${String(index + 1)}.`,
      );
    }
    if (seen.has(result.data.id)) throw new Error(`The roster lists "${result.data.id}" twice.`);
    seen.add(result.data.id);
    return toAgent(result.data, teamDefault);
  });
}

/**
 * The owner's order for giving new threads a teammate: the roster's top-level `thread_order` list of agent ids.
 * Ids that are not on the roster are ignored later; anything that is not a list of plain ids is ignored here.
 */
export function parseThreadOrder(text: string): string[] {
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    return [];
  }
  const raw: unknown = (document as { thread_order?: unknown } | null)?.thread_order;
  if (!Array.isArray(raw)) return [];
  return raw.filter((id): id is string => typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id));
}

/**
 * How many extra teammates the office may hire at once: the roster's top-level `max_extras`, a whole number from 0
 * (never hire) to 20. Anything else means "not set", so the office uses its own default.
 */
export function parseMaxExtras(text: string): number | undefined {
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    return undefined;
  }
  const raw: unknown = (document as { max_extras?: unknown } | null)?.max_extras;
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw <= 20 ? raw : undefined;
}

/** The model Quick fix threads run on (`quick_fix_model`), when it is a plain model name; the starter reads it. */
export function parseQuickFixModel(text: string): string | undefined {
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    return undefined;
  }
  const raw: unknown = (document as { quick_fix_model?: unknown } | null)?.quick_fix_model;
  return typeof raw === "string" && MODEL_NAME.test(raw) ? raw : undefined;
}

/** What the office window needs to know about each agent, in roster order (which also sets the seats). */
export interface TeamMember {
  readonly agentId: string;
  /** The agent's personal name, such as "Leo"; the page falls back to the title without one. */
  readonly name?: string;
  /** The agent's job, such as "Builder". */
  readonly title: string;
  readonly kind: string;
  readonly role?: string;
  readonly look?: AgentLook;
  readonly desk: readonly string[];
  /** How the agent runs, as declared (harness in the office); only when the office could read definitions. */
  readonly harness?: Harness;
  /** The model the roster sets for this agent (its own or the team default). */
  readonly model?: ModelChoice;
  /** A scheduled agent's shifts, each with its model. */
  readonly shifts?: readonly Shift[];
}

/** "qa-tester" becomes "Qa tester": a readable name until the roster gives a real title. */
const titleFromId = (id: string): string => id.charAt(0).toUpperCase() + id.slice(1).replaceAll("-", " ");

/**
 * The team list for the office window. With `readDefinition`, each member also gets its harness; that function
 * is only ever asked for a plain file name inside `team/agents/` (see `definitionFile`), never a path.
 */
export function teamFrom(
  agents: readonly RosterAgent[],
  readDefinition?: (file: string) => string | undefined,
): TeamMember[] {
  const harnessOf = (agent: RosterAgent): Harness => {
    const file = agent.definition === undefined ? undefined : definitionFile(agent.definition);
    const entry = {
      kind: agent.kind ?? (agent.scheduled ? SCHEDULED_KIND : "claude-code-subagent"),
      signOff: agent.signOff ?? [],
      ...(agent.definition !== undefined ? { definition: agent.definition } : {}),
    };
    return harnessFor(entry, file === undefined ? undefined : readDefinition?.(file));
  };
  return agents.map((agent) => ({
    ...(readDefinition !== undefined ? { harness: harnessOf(agent) } : {}),
    agentId: agent.id,
    ...(agent.name !== undefined ? { name: agent.name } : {}),
    title: agent.title ?? titleFromId(agent.id),
    kind: agent.kind ?? (agent.scheduled ? SCHEDULED_KIND : "claude-code-subagent"),
    desk: agent.desk ?? [],
    ...(agent.role !== undefined ? { role: agent.role } : {}),
    ...(agent.look !== undefined ? { look: agent.look } : {}),
    ...(agent.model !== undefined ? { model: agent.model } : {}),
    ...(agent.shifts !== undefined ? { shifts: agent.shifts } : {}),
  }));
}

const GITHUB_REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;

/**
 * The repositories the office may read pull request state from: the roster's top-level `github_repos` list of
 * `owner/name`. Anything that is not a plain `owner/name` is dropped, and a missing list means "not connected":
 * the office reads nothing it was not told to read (read-pr-state-for-phases).
 */
export function parseGithubRepos(text: string): string[] {
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    return [];
  }
  const raw: unknown = (document as { github_repos?: unknown } | null)?.github_repos;
  if (!Array.isArray(raw)) return [];
  const repos = raw.filter((r): r is string => typeof r === "string" && GITHUB_REPO.test(r));
  return [...new Set(repos)];
}
