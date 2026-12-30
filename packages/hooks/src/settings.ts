import { CODEX_HOOK_NAMES } from "./codex-mapping.ts";
import { HOOK_NAMES } from "./hook-mapping.ts";

/**
 * The team's model (the house rule: everyone works on Sonnet 5.5). Kept here as a plain value because
 * `cloud-hooks.ts` must run before `npm ci`, without the core package; a test checks it equals core's
 * TEAM_DEFAULT_MODEL, so the two cannot drift.
 */
export const TEAM_MODEL = "claude-sonnet-5-5";

/** Marks every hook entry the office adds, so disconnecting removes ours and nothing else. */
export const REPORTER_TAG = "parks-and-recs-reporter";

type Json = Record<string, unknown>;
interface Handler {
  type?: unknown;
  command?: unknown;
  [key: string]: unknown;
}
interface MatcherGroup {
  hooks?: Handler[];
  [key: string]: unknown;
}

export function quoted(value: string): string {
  if (/["\\\r\n$`]/.test(value))
    throw new Error(`A path for the hook contains a quote or special character: ${value}`);
  return `"${value}"`;
}

/** The shell command Claude Code runs for one hook. Paths are quoted; the tag marks it as ours. */
export function reporterCommand(nodePath: string, officeCurrent: string, hook: string): string {
  return `${quoted(nodePath)} ${quoted(`${officeCurrent}/packages/hooks/src/report.ts`)} ${hook} ${REPORTER_TAG}`;
}

/** The shell command Codex runs for one hook (add-codex-agent): the Codex reporter, quoted and tagged as ours. */
export function codexReporterCommand(nodePath: string, officeCurrent: string, hook: string): string {
  return `${quoted(nodePath)} ${quoted(`${officeCurrent}/packages/hooks/src/codex-report.ts`)} ${hook} ${REPORTER_TAG}`;
}

/**
 * Which tool's hook file a connect plan is for: its hook names, the reporter script it runs, and the name used in
 * messages. Claude Code's settings and Codex's hooks.json share one shape, so one planner serves both.
 */
export interface ConnectTarget {
  readonly hookNames: readonly string[];
  readonly script: string;
  readonly fileName: string;
}

export const CLAUDE_CODE_TARGET: ConnectTarget = {
  hookNames: HOOK_NAMES,
  script: "report.ts",
  fileName: "Claude Code settings file",
};

export const CODEX_TARGET: ConnectTarget = {
  hookNames: CODEX_HOOK_NAMES,
  script: "codex-report.ts",
  fileName: "Codex hooks file",
};

/**
 * The waiting hook that answers approvals from the office (only with `OFFICE_ANSWERS=on`). Claude Code waits for
 * it, so it is not "async", and it may wait up to ten minutes for your press of Approve or Deny.
 */
export function answerCommand(nodePath: string, officeCurrent: string): string {
  return `${quoted(nodePath)} ${quoted(`${officeCurrent}/packages/hooks/src/answer.ts`)} PermissionRequest ${REPORTER_TAG}`;
}

/** Which tools the model gate watches: starting a helper ("Agent", or "Task" in older Claude Code). */
export const GATE_MATCHER = "Agent|Task";

/**
 * The model gate on your computer (spec: Ask before a bigger model). It waits for your answer like the answer
 * hook, so it is not "async".
 */
export function gateCommand(nodePath: string, officeCurrent: string): string {
  return `${quoted(nodePath)} ${quoted(`${officeCurrent}/packages/hooks/src/model-gate-cli.ts`)} PreToolUse ${REPORTER_TAG}`;
}

/** The gate's entry for one settings file: only for helpers, and with the same wait as the answer hook. */
const gateGroup = (command: string) => ({
  matcher: GATE_MATCHER,
  hooks: [{ type: "command", command, timeout: ANSWER_TIMEOUT_SECONDS }],
});

/** Marks the hooks committed in a repository for cloud sessions (see `projectSettings`). */
export const CLOUD_TAG = "parks-and-recs-cloud";

/**
 * The two moments a cloud session may be paused right after: the end of a turn (Replied) and the end of a session.
 * Their notes are sent before the session moves on, so they are not lost (cloud-status-in-real-time). The reporter
 * gives up after 2 seconds and never fails, so the wait is short and a down relay cannot stop the session.
 */
const FOREGROUND_HOOKS: ReadonlySet<string> = new Set(["Stop", "SessionEnd"]);

/** One cloud reporter entry: a background send, except the end of a turn or session, which is waited for. */
function cloudEntry(hook: string, command: string): Handler {
  return FOREGROUND_HOOKS.has(hook)
    ? { type: "command", command, timeout: 5 }
    : { type: "command", command, async: true, timeout: 5 };
}

/**
 * The `.claude/settings.json` committed in a repository so its cloud sessions report to the Cloud crew relay.
 * Cloud sessions read only the repository's settings, not your computer's. The command uses Claude Code's
 * `$CLAUDE_PROJECT_DIR` (the repository's folder in that session) and the cloud-only tag, so on your own
 * computer it does nothing and your own reporter stays the only one sending.
 */
export function projectSettings(): string {
  const hooks = new Map<string, MatcherGroup[]>(
    HOOK_NAMES.map((hook) => [
      hook,
      [
        {
          hooks: [
            cloudEntry(hook, `node "$CLAUDE_PROJECT_DIR/packages/hooks/src/report.ts" ${hook} ${CLOUD_TAG}`),
          ],
        },
      ],
    ]),
  );
  const gate = `node "$CLAUDE_PROJECT_DIR/packages/hooks/src/model-gate-cli.ts" PreToolUse ${CLOUD_TAG}`;
  hooks.set("PreToolUse", [...(hooks.get("PreToolUse") ?? []), gateGroup(gate)]);
  return serialize({ model: TEAM_MODEL, hooks: Object.fromEntries(hooks) });
}

/**
 * Marks the hooks set up in the folder ABOVE the repository, where Claude project threads open (see
 * `outsideSettings`). It must not contain `CLOUD_TAG` or `REPORTER_TAG`, so neither check mistakes it for theirs.
 */
export const OUTSIDE_TAG = "parks-and-recs-outside";

/**
 * The settings for the folder above the repository. Claude Code loads hooks only from the folder a session opens
 * in, and project threads open one folder up, so the repository's committed hooks never load there. These run
 * the same reporter by its full path (`$CLAUDE_PROJECT_DIR` would be the folder above). The model is set to the
 * team's (Sonnet 5.5). Other settings and hooks are kept; our own entries are replaced, so running it again gives
 * the same file.
 */
export function outsideSettings(existingText: string | undefined, repoDir: string): string {
  const reporter = quoted(`${repoDir}/packages/hooks/src/report.ts`);
  const gate = `node ${quoted(`${repoDir}/packages/hooks/src/model-gate-cli.ts`)} PreToolUse ${OUTSIDE_TAG}`;
  return reporterSettings(existingText, (hook) => `node ${reporter} ${hook} ${OUTSIDE_TAG}`, gate);
}

/**
 * The cloud reporter's entries in a settings file, whatever command runs it: one entry per hook (ours replaced,
 * everything else kept), the team's model, and optionally one more command run before each tool (the model gate).
 * Running it again gives the same file.
 */
export function reporterSettings(
  existingText: string | undefined,
  commandFor: (hook: string) => string,
  gate?: string,
): string {
  const settings = parseSettings(existingText);
  const hooks = hooksOf(settings);
  for (const hook of HOOK_NAMES) {
    const others = (hooks.get(hook) ?? [])
      .map((group) => ({
        ...group,
        hooks: (group.hooks ?? []).filter((handler) => !hasTag(handler, OUTSIDE_TAG)),
      }))
      .filter((group) => group.hooks.length > 0);
    hooks.set(hook, [...others, { hooks: [cloudEntry(hook, commandFor(hook))] }]);
  }
  if (gate !== undefined) hooks.set("PreToolUse", [...(hooks.get("PreToolUse") ?? []), gateGroup(gate)]);
  return serialize({ ...settings, model: TEAM_MODEL, hooks: Object.fromEntries(hooks) });
}

/**
 * Whether a folder's own settings already run the committed cloud hooks. The outside hooks then stay quiet, so a
 * session that opens inside the repository never reports a moment twice. Anything unreadable means "no".
 */
export function reportsItself(settingsText: string | undefined): boolean {
  try {
    for (const groups of hooksOf(parseSettings(settingsText)).values()) {
      if (groups.some((group) => (group.hooks ?? []).some((handler) => hasTag(handler, CLOUD_TAG))))
        return true;
    }
  } catch {
    // Not valid settings: nothing there reports.
  }
  return false;
}

/** A handler whose command ends with this tag as its last word (tags are never matched inside other words). */
const hasTag = (handler: Handler, tag: string): boolean =>
  typeof handler.command === "string" && handler.command.trimEnd().split(/\s+/).at(-1) === tag;

/** Seconds Claude Code gives the waiting hook: its ten minutes, plus a little for the last reply. */
export const ANSWER_TIMEOUT_SECONDS = 610;

const isOurs = (handler: Handler): boolean =>
  typeof handler.command === "string" && handler.command.includes(REPORTER_TAG);

/** Which of our scripts a handler runs, so the reporter and the waiting hook are told apart. */
const runs = (handler: Handler, script: string): boolean =>
  isOurs(handler) &&
  typeof handler.command === "string" &&
  (handler.command.includes(`/${script}" `) || handler.command.includes(`/${script} `));

export function parseSettings(text: string | undefined, fileName = CLAUDE_CODE_TARGET.fileName): Json {
  if (text === undefined || text.trim() === "") return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Your ${fileName} is not valid JSON, so it was left untouched.`);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(`Your ${fileName} is not a JSON object, so it was left untouched.`);
  }
  return parsed as Json;
}

function hooksOf(settings: Json): Map<string, MatcherGroup[]> {
  const hooks = settings.hooks;
  if (typeof hooks !== "object" || hooks === null) return new Map();
  return new Map(
    Object.entries(hooks as Record<string, unknown>).map(([hook, groups]) => [
      hook,
      Array.isArray(groups) ? (groups as MatcherGroup[]) : [],
    ]),
  );
}

export const serialize = (settings: Record<string, unknown>): string =>
  `${JSON.stringify(settings, null, 2)}\n`;

export interface ConnectPlan {
  readonly newText: string;
  readonly added: readonly { readonly hook: string; readonly command: string }[];
}

/**
 * Adds one background ("async") command hook per reported moment, after the owner's own hooks, and, when given,
 * the waiting hook that answers approvals from the office. Already-connected hooks are skipped, so connecting
 * twice changes nothing.
 */
export function planConnect(
  originalText: string | undefined,
  command: (hook: string) => string,
  answer?: string,
  gate?: string,
  target: ConnectTarget = CLAUDE_CODE_TARGET,
): ConnectPlan {
  const settings = parseSettings(originalText, target.fileName);
  // A Map (not a plain object) so a key such as "__proto__" in the file cannot change object behaviour.
  const hooks = hooksOf(settings);
  const added: { hook: string; command: string }[] = [];

  const wanted: { hook: string; script: string; entry: Handler & { command: string }; matcher?: string }[] =
    target.hookNames.map((hook) => ({
      hook,
      script: target.script,
      entry: { type: "command", command: command(hook), async: true, timeout: 5 },
    }));
  if (answer !== undefined) {
    wanted.push({
      hook: "PermissionRequest",
      script: "answer.ts",
      entry: { type: "command", command: answer, timeout: ANSWER_TIMEOUT_SECONDS },
    });
  }
  if (gate !== undefined) {
    wanted.push({
      hook: "PreToolUse",
      script: "model-gate-cli.ts",
      entry: { type: "command", command: gate, timeout: ANSWER_TIMEOUT_SECONDS },
      matcher: GATE_MATCHER,
    });
  }
  for (const { hook, script, entry, matcher } of wanted) {
    const groups = hooks.get(hook) ?? [];
    if (groups.some((group) => (group.hooks ?? []).some((handler) => runs(handler, script)))) continue;
    hooks.set(hook, [...groups, { ...(matcher !== undefined ? { matcher } : {}), hooks: [entry] }]);
    added.push({ hook, command: entry.command });
  }

  if (added.length === 0 && originalText !== undefined) return { newText: originalText, added };
  return { newText: serialize({ ...settings, hooks: Object.fromEntries(hooks) }), added };
}

/**
 * Takes the office's hooks out again. If nothing else changed since connecting, the backup is
 * restored byte for byte; otherwise only our tagged entries are removed and the rest is kept.
 */
export function planDisconnect(
  currentText: string,
  backupText: string | undefined,
  command: (hook: string) => string,
  answer?: string,
  gate?: string,
  target: ConnectTarget = CLAUDE_CODE_TARGET,
): string {
  if (
    backupText !== undefined &&
    planConnect(backupText, command, answer, gate, target).newText === currentText
  )
    return backupText;

  const settings = parseSettings(currentText, target.fileName);
  const kept = new Map<string, MatcherGroup[]>();
  for (const [hook, groups] of hooksOf(settings)) {
    const remaining = groups
      .map((group) => ({ ...group, hooks: (group.hooks ?? []).filter((handler) => !isOurs(handler)) }))
      .filter((group) => group.hooks.length > 0);
    if (remaining.length > 0) kept.set(hook, remaining);
  }

  const { hooks: _removed, ...rest } = settings;
  return serialize(kept.size > 0 ? { ...rest, hooks: Object.fromEntries(kept) } : rest);
}
