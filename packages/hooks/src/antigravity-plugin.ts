import { ANTIGRAVITY_HOOK_NAMES } from "./antigravity-mapping.ts";
import { fromWindowsPath } from "./project-name.ts";
import { quoted, REPORTER_TAG } from "./settings.ts";
import type { RunWindows } from "./windows-codex.ts";

/** Directory name for the single toggleable Antigravity plugin under `~/.gemini/config/plugins/`. */
export const ANTIGRAVITY_PLUGIN_NAME = "parks-and-recs";

const CLAUDE_TO_ANTIGRAVITY_TOOLS: ReadonlyMap<string, readonly string[]> = new Map([
  ["Read", ["read_file"]],
  ["Grep", ["read_file"]],
  ["Glob", ["read_file"]],
  ["Edit", ["edit_file"]],
  ["MultiEdit", ["edit_file"]],
  ["Write", ["write_file"]],
  ["Bash", ["run_command", "manage_task"]],
  ["WebSearch", ["search_web"]],
  ["WebFetch", ["search_web"]],
]);

const DEFAULT_ANTIGRAVITY_TOOLS = [
  "read_file",
  "edit_file",
  "write_file",
  "run_command",
  "manage_task",
  "search_web",
] as const;

/** Maps a Claude tool list string (e.g. `"Read, Edit, Bash"`) to unique Antigravity native tool names. */
export function translateTools(rawTools: string | undefined): string[] {
  if (rawTools === undefined || rawTools.trim() === "") return [...DEFAULT_ANTIGRAVITY_TOOLS];
  const out: string[] = [];
  for (const name of rawTools.split(",").map((t) => t.trim())) {
    const mapped = CLAUDE_TO_ANTIGRAVITY_TOOLS.get(name);
    if (mapped === undefined) continue;
    for (const tool of mapped) {
      if (!out.includes(tool)) out.push(tool);
    }
  }
  return out.length > 0 ? out : [...DEFAULT_ANTIGRAVITY_TOOLS];
}

/** Splits a `team/agents/*.md` file into frontmatter key/values and markdown body. */
function splitFrontmatter(markdown: string): { meta: Map<string, string>; body: string } {
  const lines = markdown.split(/\r?\n/);
  const meta = new Map<string, string>();
  if (lines[0]?.trim() !== "---") return { meta, body: markdown.trimStart() };
  const end = lines.indexOf("---", 1);
  if (end === -1) return { meta, body: markdown.trimStart() };
  for (const line of lines.slice(1, end)) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined) meta.set(match[1], match[2].trim());
  }
  return {
    meta,
    body: lines
      .slice(end + 1)
      .join("\n")
      .trimStart(),
  };
}

/**
 * Translates one shared company role definition (`team/agents/<role>.md`) into Antigravity's plugin agent
 * format: keeps the prose body verbatim, translates Claude tools to native Antigravity tools, drops Claude's
 * `model`, and marks it as a subagent.
 */
export function translateAgentForAntigravity(fileName: string, markdown: string): string {
  const { meta, body } = splitFrontmatter(markdown);
  const name = meta.get("name") ?? fileName.replace(/\.md$/, "");
  const description = meta.get("description") ?? `Parks & Recs ${name} role.`;
  const tools = translateTools(meta.get("tools"));
  const safeDescription = description.replace(/"/g, '\\"');
  return [
    "---",
    `name: ${name}`,
    `description: "${safeDescription}"`,
    "subagent: true",
    "mainAgent: false",
    `tools: [${tools.join(", ")}]`,
    "---",
    "",
    body.trimEnd(),
    "",
  ].join("\n");
}

/** Command Antigravity runs on macOS/Linux for one lifecycle hook. */
export function antigravityCommand(nodePath: string, officeCurrent: string, hook: string): string {
  const reporter = quoted(`${officeCurrent}/packages/hooks/src/antigravity-report.ts`);
  return `${quoted(nodePath)} ${reporter} ${hook} ${REPORTER_TAG}`;
}

/** Quote a Windows `cmd /c` argument only when needed (quoting simple names like `Ubuntu` breaks `wsl.exe -d`). */
const cmdArg = (value: string): string => (/^[A-Za-z0-9._/-]+$/.test(value) ? value : quoted(value));

/** Command Antigravity on Windows runs through `wsl.exe` to call the Ubuntu reporter. */
export function antigravityWindowsCommand(
  distro: string,
  nodePath: string,
  officeCurrent: string,
  hook: string,
): string {
  if (!/^[\w.-]+$/.test(distro)) throw new Error(`The Ubuntu (WSL) name is not a plain name: ${distro}`);
  const reporter = cmdArg(`${officeCurrent}/packages/hooks/src/antigravity-report.ts`);
  return `wsl.exe -d ${cmdArg(distro)} -e ${cmdArg(nodePath)} ${reporter} ${hook} ${REPORTER_TAG} windows-app`;
}

const SHARED_RULES = `# Parks & Recs team rules

- Start every work thread with its role in the title (for example \`Builder: ...\`, \`Reviewer: ...\`, \`Spec writer: ...\`, \`UX designer: ...\`, \`QA tester: ...\`, \`Release keeper: ...\`, \`Quick fix: ...\`, or \`Generalist: ...\`).
- Put \`Role: <role>\` and \`Feature: <topic or none>\` at the very top of thread instructions so the office seats the session on the right teammate.
- Always delegate work to the matching Parks & Recs role subagent via \`invoke_subagent\` (\`spec-writer\`, \`ux-designer\`, \`builder\`, \`quick-fix\`, \`reviewer\`, \`qa-tester\`, \`release-keeper\`, or \`generalist\`) so the task runs under that role's profile and lights up the right teammate's desk in the office.
- When calling \`invoke_subagent\`, pass a short descriptive task label in \`Role\` (for example \`"Auth Token Fix"\` or \`"PR #42 Review"\`, never just \`"Builder"\` or \`"Reviewer"\`).
- Work spec-first: read the project's \`AGENTS.md\`, \`CLAUDE.md\`, or \`CONTRIBUTING.md\` before editing code, and wait for owner approval on proposals before building.
- Test first: write the failing test, make it pass, then refactor.
- Never merge a pull request, delete data, or add a dependency without the owner's sign-off.
- Never commit secrets, tokens, or keys.
- Before presenting any pull request or finished code change to the owner, always delegate it to \`reviewer\` (and \`qa-tester\` for user-facing changes) first, and resolve any findings before handing off.
- When a phase ends, write a short hand-off note naming the next role, the feature, and where the result is.
- To propose or introduce a new agent for this project, read \`docs/introduce-an-agent.md\` in the parks-and-recs repo and run \`office:introduce-agent\`; never edit \`team/roster.yaml\` and never approve yourself.
`;

export interface AntigravityPluginInput {
  readonly version: string;
  readonly command: (hook: string) => string;
  /** Map of `team/agents/<role>.md` basename to file contents. */
  readonly agents: ReadonlyMap<string, string>;
}

/** Pure planner returning the exact relative file paths and contents for the Antigravity plugin bundle. */
export function buildAntigravityPluginFiles(input: AntigravityPluginInput): Map<string, string> {
  const files = new Map<string, string>();
  files.set(
    "plugin.json",
    `${JSON.stringify(
      {
        name: ANTIGRAVITY_PLUGIN_NAME,
        displayName: "Parks & Recs",
        version: input.version,
        description:
          "Reports Antigravity activity to your local Parks & Recs office and shares team role profiles.",
      },
      null,
      2,
    )}\n`,
  );

  const flat = (hook: string) => [{ type: "command", command: input.command(hook), timeout: 5 }];
  const grouped = (hook: string) => [
    { matcher: "*", hooks: [{ type: "command", command: input.command(hook), timeout: 5 }] },
  ];
  files.set(
    "hooks.json",
    `${JSON.stringify(
      {
        [REPORTER_TAG]: {
          SessionStart: flat("SessionStart"),
          PreInvocation: flat("PreInvocation"),
          PreToolUse: grouped("PreToolUse"),
          PostToolUse: grouped("PostToolUse"),
          Stop: flat("Stop"),
        },
      },
      null,
      2,
    )}\n`,
  );

  files.set("rules/AGENTS.md", SHARED_RULES);

  for (const [fileName, content] of [...input.agents.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (!/^[a-z0-9][a-z0-9-]*\.md$/.test(fileName)) continue;
    files.set(`agents/${fileName}`, translateAgentForAntigravity(fileName, content));
  }

  return files;
}

/** Finds the Windows Antigravity plugin folder from Ubuntu (WSL), or undefined outside WSL. */
export function locateWindowsAntigravityPluginDir(
  env: NodeJS.ProcessEnv,
  run: RunWindows,
): string | undefined {
  if (env.WSL_DISTRO_NAME === undefined) return undefined;
  const profile = run("cmd.exe", ["/c", "echo", "%USERPROFILE%"])?.trim();
  if (profile === undefined || profile === "" || profile === "%USERPROFILE%") return undefined;
  return `${fromWindowsPath(profile)}/.gemini/config/plugins/${ANTIGRAVITY_PLUGIN_NAME}`;
}

export { ANTIGRAVITY_HOOK_NAMES };
