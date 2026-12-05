import { parse } from "yaml";
import { z } from "zod";
import type { AgentLook, RosterAgent } from "../state/index.ts";
import { definitionFile, harnessFor, type Harness } from "./harness.ts";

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
});
type AgentEntry = z.infer<typeof agentSchema>;

/** Field names in error messages, so the owner knows which line to fix. */
function problemWith(error: z.ZodError): string {
  const field = error.issues[0]?.path.filter((part) => typeof part === "string")[0];
  return field === undefined ? "an entry" : `"${field}"`;
}

function toAgent(entry: AgentEntry): RosterAgent & { readonly desk: readonly string[] } {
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
  };
}

/**
 * Reads `team/roster.yaml`. Only the fields the office uses are checked; other fields (shifts, scope) are left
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
    return toAgent(result.data);
  });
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
  }));
}
