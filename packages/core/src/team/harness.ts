import { outsideToolOf } from "./outside-tools.ts";

/**
 * How an agent runs, as the owner declared it: where it runs, which definition file sets it up, which model and
 * tools that file names, and which steps need the owner's sign-off. Pure functions over text, so the server
 * reads the files and tests pass strings.
 */
export interface Harness {
  readonly runsOn: "computer" | "schedule";
  /** The tool it works through when that is not Claude Code, such as "OpenAI Codex" (see outside-tools.ts). */
  readonly outsideTool?: string;
  /** The definition's file name only, such as "builder.md". Never a path. */
  readonly definition?: string;
  /** The definition's `model:`; absent means Claude Code's default. */
  readonly model?: string;
  /** The definition's `tools:`; "all" when it names none (Claude Code then allows every tool). */
  readonly tools: readonly string[] | "all";
  readonly signOff: readonly string[];
}

/** What `harnessFor` needs from a roster entry. */
export interface HarnessEntry {
  readonly kind: string;
  readonly definition?: string;
  readonly signOff: readonly string[];
}

const SCHEDULED_KIND = "scheduled-task-group";
/** "team/agents/<plain-name>.md" and nothing else: no "..", no sub-folders, no other folder. */
const DEFINITION_PATH = /^team\/agents\/([a-z0-9][a-z0-9-]{0,63}\.md)$/;
/** Tool names are plain words, such as "Read" or "mcp__github__search". */
const TOOL_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
/** Model names such as "sonnet", "haiku" or "claude-opus-5-5". */
export const MODEL_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/** The file name of a definition inside `team/agents/`, or undefined for any other path. */
export function definitionFile(path: string): string | undefined {
  return DEFINITION_PATH.exec(path)?.[1];
}

/**
 * Reads only `tools` and `model` from the lines between the first two `---`. The rest of the file (the
 * agent's instructions) is never looked at, and values that are not plain names are dropped.
 */
export function frontMatter(text: string): { tools?: readonly string[]; model?: string } {
  const lines = text.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return {};
  const end = lines.indexOf("---", 1);
  if (end === -1) return {};

  let tools: string[] | undefined;
  let model: string | undefined;
  for (const line of lines.slice(1, end)) {
    const match = /^(tools|model):\s*(.*)$/.exec(line);
    const value = match?.[2]?.trim() ?? "";
    if (match?.[1] === "tools")
      tools = value
        .split(",")
        .map((t) => t.trim())
        .filter((t) => TOOL_NAME.test(t));
    if (match?.[1] === "model" && MODEL_NAME.test(value)) model = value;
  }
  return { ...(tools === undefined ? {} : { tools }), ...(model === undefined ? {} : { model }) };
}

/**
 * The harness for one roster entry. `definitionText` is the definition file's text, or undefined when there is
 * none; it is only used when the entry's definition is a file inside `team/agents/`.
 */
export function harnessFor(entry: HarnessEntry, definitionText: string | undefined): Harness {
  const file = entry.definition === undefined ? undefined : definitionFile(entry.definition);
  const facts = file !== undefined && definitionText !== undefined ? frontMatter(definitionText) : {};
  const outsideTool = outsideToolOf(entry.kind);
  return {
    runsOn: entry.kind === SCHEDULED_KIND ? "schedule" : "computer",
    ...(outsideTool === undefined ? {} : { outsideTool }),
    ...(file === undefined ? {} : { definition: file }),
    ...(facts.model === undefined ? {} : { model: facts.model }),
    tools: facts.tools ?? "all",
    signOff: entry.signOff,
  };
}
