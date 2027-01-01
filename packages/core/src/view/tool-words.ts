/**
 * What a tool step means, in plain words, for bubbles, the team list and the Board. One table for Claude Code's
 * own tools (Open/Closed: a new tool is one row) and one for well-known connectors. Only the tool's NAME is ever
 * read, never its input, so commands, prompts and file names cannot leak in here.
 */
const TOOL_PHRASES: ReadonlyMap<string, string> = new Map([
  ["Bash", "Running a command"],
  ["Edit", "Editing a file"],
  ["Read", "Reading files"],
  ["Grep", "Searching the code"],
  ["Glob", "Searching the code"],
  ["WebSearch", "Looking things up"],
  ["WebFetch", "Looking things up"],
  ["Write", "Writing a new file"],
  ["NotebookEdit", "Editing a notebook"],
  ["Agent", "Handing work to a helper"],
  ["Task", "Handing work to a helper"],
  ["TodoWrite", "Updating its to-do list"],
  ["TaskCreate", "Updating its to-do list"],
  ["TaskUpdate", "Updating its to-do list"],
  ["Skill", "Using a skill"],
  ["AskUserQuestion", "Asking you a question"],
  ["ExitPlanMode", "Finishing a plan"],
  ["ToolSearch", "Getting its tools ready"],
  ["read_file", "Reading files"],
  ["edit_file", "Editing a file"],
  ["write_file", "Writing a new file"],
  ["run_command", "Running a command"],
  ["search_web", "Looking things up"],
  ["ask_question", "Asking you a question"],
  ["invoke_subagent", "Handing work to a helper"],
  ["send_message", "Sending a message"],
  ["exit_plan_mode", "Finishing a plan"],
  ["update_steps", "Updating its to-do list"],
  ["update_focus", "Updating its status"],
  ["generate_image", "Generating an image"],
]);

/** Connector (MCP server) names people know, in their usual spelling. Keys are lower case. */
const CONNECTOR_NAMES: ReadonlyMap<string, string> = new Map([
  ["github", "GitHub"],
  ["gmail", "Gmail"],
  ["google_calendar", "Google Calendar"],
  ["google_drive", "Google Drive"],
  ["google_sheets", "Google Sheets"],
  ["claude-in-chrome", "Chrome"],
  ["slack", "Slack"],
  ["linear", "Linear"],
  ["notion", "Notion"],
  ["figma", "Figma"],
  ["stripe", "Stripe"],
  ["supabase", "Supabase"],
]);

const SOME_CONNECTOR = "Using a connector";
/** Connector tools are named mcp__<server>__<tool>; plugin servers are plugin_<plugin>_<server>. */
const MCP_TOOL = /^mcp__(.+?)__/;
const PLUGIN_PREFIX = /^plugin_[^_]+_/;
/** Only names made of words are shown; anything with digits (an id) is not. */
const WORDY = /^[A-Za-z][A-Za-z _-]{0,63}$/;

function connectorWords(tool: string): string {
  const server = MCP_TOOL.exec(tool)?.[1]?.replace(PLUGIN_PREFIX, "");
  if (server === undefined || !WORDY.test(server)) return SOME_CONNECTOR;
  return `Using ${CONNECTOR_NAMES.get(server.toLowerCase()) ?? server.replace(/[_-]/g, " ")}`;
}

/** "ListMcpResources" → "list mcp resources". */
const spaced = (name: string): string => name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

export function toolWords(tool: string): string {
  const known = TOOL_PHRASES.get(tool);
  if (known !== undefined) return known;
  if (/^mcp[_-]/i.test(tool)) return connectorWords(tool);
  return WORDY.test(tool) ? `Using ${spaced(tool)}` : "Using a tool";
}
