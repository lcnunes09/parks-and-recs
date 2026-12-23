import { parse as parseYaml } from "yaml";
import { looksLikeSecret } from "../events/secret-detector.ts";
import { tierOf, TEAM_DEFAULT_MODEL } from "../models/model-policy.ts";
import { MODEL_NAME } from "../team/harness.ts";

/** Sizes the owner's agent library allows. One place, so the editor and the server agree. */
export const LIBRARY_LIMITS = {
  agents: 40,
  projects: 20,
  projectName: 60,
  short: 90,
  description: 240,
  rulesBytes: 8 * 1024,
  name: 40,
  fileBytes: 16 * 1024,
  maxVersion: 1_000_000,
} as const;

/** The fixed refusal words, in one place. They never repeat what was typed. */
export const REFUSAL = {
  secret: "That looks like a secret, so nothing was saved.",
  markup: "Plain text only. Remove the markup and try again.",
  model: "Pick a Sonnet or Haiku model. Others need your OK first.",
  tools: "Only known tools are allowed.",
  empty: "Cannot be empty.",
} as const;

/** The one address pattern for an agent. */
export const AGENT_SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** The four headings the editor offers. Only offered: a file with other headings is kept as typed. */
export const RULE_PARTS = ["Role", "Mission", "Core directives", "Workflow"] as const;

export interface AgentDefinition {
  /** Lower-case address word, such as `builder`. */
  readonly slug: string;
  readonly name: string;
  readonly short: string;
  readonly description: string;
  /** The rules text as typed (control characters removed). */
  readonly rules: string;
  /** The parts found under the offered headings; empty when the rules use other headings. */
  readonly parts: Readonly<Record<string, string>>;
  readonly model: string | undefined;
  readonly tools: readonly string[];
  readonly version: number;
}

export interface DefinitionError {
  readonly field: string;
  /** Fixed words only: never the submitted value. */
  readonly reason: string;
}

export type DefinitionResult =
  | { readonly ok: true; readonly definition: AgentDefinition }
  | { readonly ok: false; readonly errors: readonly DefinitionError[] };

/** The tools an agent file may name. Anything else is refused, so a file cannot widen what a helper may do. */
export const KNOWN_TOOLS = [
  "Read",
  "Grep",
  "Glob",
  "Write",
  "Edit",
  "Bash",
  "WebFetch",
  "WebSearch",
] as const;

// Zero-width and direction-changing characters can hide text from a reader, so rules never keep them.
const INVISIBLE_CHARS = String.raw`[\u200b-\u200f\u061c\u2028\u2029\u202a-\u202e\u2060-\u2069\ufeff\u{e0000}-\u{e007f}]`;
// eslint-disable-next-line security/detect-non-literal-regexp -- built from the constant above
const INVISIBLE = new RegExp(INVISIBLE_CHARS, "gu");
// eslint-disable-next-line security/detect-non-literal-regexp -- built from the constant above
const HAS_INVISIBLE = new RegExp(INVISIBLE_CHARS, "u");

// eslint-disable-next-line no-control-regex
const CONTROL_LINE = /[\u0000-\u001f\u007f]/;
// eslint-disable-next-line no-control-regex
const CONTROL_KEEP_BREAKS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
// Rules are text for agents, so ordinary angle brackets (`<topic>`) stay; only active markup is refused.
const ACTIVE_MARKUP =
  /<\/?(script|iframe|style|object|embed|html|body|link|meta|img|svg|form)\b|<!--|javascript:/i;

/** A model must be a plain name the office allows without asking (Sonnet or Haiku). */
export function checkModel(model: string): DefinitionError | undefined {
  return MODEL_NAME.test(model) && tierOf(model) === "allowed"
    ? undefined
    : { field: "model", reason: REFUSAL.model };
}

export function checkTools(tools: readonly string[]): DefinitionError | undefined {
  return tools.every((tool) => (KNOWN_TOOLS as readonly string[]).includes(tool))
    ? undefined
    : { field: "tools", reason: REFUSAL.tools };
}

/** The model an agent gets when none is chosen. */
export const DEFAULT_AGENT_MODEL = TEAM_DEFAULT_MODEL;

/** A one-line field, checked with fixed refusal words. */
export function checkLine(field: string, text: string, max: number): DefinitionError | undefined {
  if (text.length === 0) return { field, reason: REFUSAL.empty };
  if (text.length > max) return { field, reason: `Too long. ${max} characters at most.` };
  if (CONTROL_LINE.test(text) || HAS_INVISIBLE.test(text) || /[<>]/.test(text))
    return { field, reason: REFUSAL.markup };
  if (looksLikeSecret(text)) return { field, reason: REFUSAL.secret };
  return undefined;
}

/** The rules text: control characters stripped, then size, markup and secret checks. */
export function cleanRules(text: string): { text: string; error?: DefinitionError } {
  const cleaned = text.replace(CONTROL_KEEP_BREAKS, "").replace(INVISIBLE, "").replace(/\r\n?/g, "\n").trim();
  const field = "rules";
  if (cleaned.length === 0) return { text: cleaned, error: { field, reason: REFUSAL.empty } };
  if (Buffer.byteLength(cleaned, "utf8") > LIBRARY_LIMITS.rulesBytes)
    return { text: cleaned, error: { field, reason: "Too long. 8 KB at most." } };
  if (ACTIVE_MARKUP.test(cleaned)) return { text: cleaned, error: { field, reason: REFUSAL.markup } };
  if (looksLikeSecret(cleaned)) return { text: cleaned, error: { field, reason: REFUSAL.secret } };
  return { text: cleaned };
}

/** Finds the text under each offered heading, when the rules use them. */
export function rulePartsOf(rules: string): Record<string, string> {
  const parts = new Map<string, string[]>();
  let current: string[] | undefined;
  for (const line of rules.split("\n")) {
    const heading = /^##\s+(.+?)\s*$/.exec(line)?.[1];
    if (heading !== undefined) {
      current = (RULE_PARTS as readonly string[]).includes(heading) ? [] : undefined;
      if (current !== undefined) parts.set(heading, current);
      continue;
    }
    current?.push(line);
  }
  return Object.fromEntries([...parts].map(([part, body]) => [part, body.join("\n").trim()]));
}

/** Turns an agent file (front matter, then the rules) into a record, or refuses it with fixed words. */
export function parseDefinition(text: string, slug: string): DefinitionResult {
  const errors: DefinitionError[] = [];
  if (!AGENT_SLUG.test(slug))
    return { ok: false, errors: [{ field: "slug", reason: "Use lower-case letters, digits and dashes." }] };
  if (Buffer.byteLength(text, "utf8") > LIBRARY_LIMITS.fileBytes)
    return { ok: false, errors: [{ field: "", reason: "The file is too large." }] };
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replace(/\r\n?/g, "\n"));
  if (!match) return { ok: false, errors: [{ field: "", reason: "The file must start with front matter." }] };
  let meta: Record<string, unknown>;
  try {
    const loaded: unknown = parseYaml(match[1] ?? "");
    if (typeof loaded !== "object" || loaded === null || Array.isArray(loaded)) throw new Error("not a map");
    meta = loaded as Record<string, unknown>;
  } catch {
    return { ok: false, errors: [{ field: "", reason: "The front matter could not be read." }] };
  }
  const str = (key: string): string => {
    const value = new Map(Object.entries(meta)).get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const name = str("name");
  const short = str("short");
  const description = str("description");
  for (const [field, value, max] of [
    ["name", name, LIBRARY_LIMITS.name],
    ["short", short, LIBRARY_LIMITS.short],
    ["description", description, LIBRARY_LIMITS.description],
  ] as const) {
    const error = checkLine(field, value, max);
    if (error) errors.push(error);
  }
  const model = str("model");
  const modelError = model === "" ? undefined : checkModel(model);
  if (modelError) errors.push(modelError);
  const rawVersion = new Map(Object.entries(meta)).get("version");
  const version = rawVersion === undefined ? 1 : rawVersion;
  if (
    typeof version !== "number" ||
    !Number.isInteger(version) ||
    version < 1 ||
    version > LIBRARY_LIMITS.maxVersion
  )
    errors.push({ field: "version", reason: "The version must be a whole number from 1." });
  const rules = cleanRules(match[2] ?? "");
  if (rules.error) errors.push(rules.error);
  const tools = str("tools")
    .split(",")
    .map((tool) => tool.trim())
    .filter((tool) => tool !== "");
  const toolsError = checkTools(tools);
  if (toolsError) errors.push(toolsError);
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    definition: {
      slug,
      name,
      short,
      description,
      rules: rules.text,
      parts: rulePartsOf(rules.text),
      model: model === "" ? undefined : model,
      tools,
      version: version as number,
    },
  };
}
