import { randomUUID } from "node:crypto";
import {
  parseOfficeToken,
  parseRoster,
  type RunsIn,
  type WorkKind,
  type WorkUsage,
} from "@parks-and-recs/core";
import type { OfficeAddress, SendOutcome } from "./send.ts";
import type { RememberedSession } from "./session-memory.ts";
import { cloudOriginFrom } from "./cloud-origin.ts";
import { runsInFrom } from "./runs-in.ts";
import { reportsItself } from "./settings.ts";
import { CLAUDE_CODE, type HookTable } from "./hook-mapping.ts";
import { pullRequestOpened } from "./pull-request.ts";
import { threadTitleOf } from "./first-lines.ts";
import { toEvent } from "./to-event.ts";
import type { UsageReading, UsageTarget } from "./usage/read-usage.ts";
import { usageTarget } from "./usage/usage-target.ts";

const readOrUndefined = (read: (() => string) | undefined): string | undefined => {
  try {
    return read?.();
  } catch {
    return undefined;
  }
};

const DEFAULT_PORT = 4317;

/** Everything the reporter touches, passed in so tests run without a real Claude Code or office. */
export interface ReporterDeps {
  readonly hookName: string;
  /** Which agent tool ran the hook: Claude Code unless said otherwise (Codex has its own entry, codex-report.ts). */
  readonly tool?: HookTable;
  readonly readStdin: () => Promise<string>;
  readonly readOfficeEnv: () => string;
  readonly readRoster: () => string;
  readonly env: NodeJS.ProcessEnv;
  readonly now: () => Date;
  readonly newId?: () => string;
  readonly projectFor: (cwd: string) => string;
  readonly send: (note: object, address: OfficeAddress) => Promise<SendOutcome>;
  /** Where the session runs, when the entry point knows (Codex: the Windows desktop app or the terminal). */
  readonly runsIn?: RunsIn;
  /** Cloud sessions post to the Cloud crew relay instead of an office on this machine. */
  readonly sendToRelay?: (note: object, url: string) => Promise<SendOutcome>;
  /**
   * Run from the hooks committed in a repository (`.claude/settings.json`). Those also run on your own computer,
   * where your own reporter already sends each note, so they act only in a cloud session.
   */
  readonly cloudOnly?: boolean;
  /**
   * Run from the hooks set up in the folder above the repository (`OUTSIDE_TAG`). They stay quiet only when the
   * session opened inside the repository, whose own hooks were then loaded and already send.
   */
  readonly outside?: boolean;
  /** The repository's folder, to compare with the folder the session opened in. */
  readonly repoFolder?: string;
  /** The opening folder's settings, for a payload with no transcript path (older Claude Code). */
  readonly readProjectSettings?: () => string;
  /** The kind of work the branch in a folder names, such as "fix" (one-teammate-per-thread); left out, none is sent. */
  readonly readKind?: (cwd: string) => WorkKind | undefined;
  /** The feature (branch topic) a folder's branch names (work-pipeline); left out, none is sent. */
  readonly readFeature?: (cwd: string) => string | undefined;
  /** The name of the branch a folder is on (fix-thread-names-and-status); left out, none is sent. */
  readonly readBranch?: (cwd: string) => string | undefined;
  /** The number of the signed note this cloud reporter came from (automatic-updates); left out, notes carry none. */
  readonly reporterBuild?: () => number | undefined;
  /** The rules version this computer last read with the `rules` command, when any (projects-fetch-rules-themselves). */
  readonly rulesRead?: () => number | undefined;
  /**
   * The session's own log, for a cloud thread's role (find-thread-role-reliably): the first prompt can reach an older
   * reporter, which cannot name the role, so a later note reads the first message from the log once and names it.
   */
  readonly sessionLog?: {
    /** The session's first message, from the log the hook's payload points to; nothing when it cannot be read. */
    readonly firstMessage: (payload: unknown) => string | undefined;
    /** Whether this session's log was already looked at (or its role already sent). */
    readonly isRead: (sessionId: string) => boolean;
    readonly markRead: (sessionId: string) => void;
    /** The thread's name from the same log (show-real-thread-titles); left out, no name is read from the log. */
    readonly title?: (payload: unknown) => string | undefined;
    /** The name last sent for this session from the log, when one was. */
    readonly titleSent?: (sessionId: string) => string | undefined;
    readonly markTitle?: (sessionId: string, title: string) => void;
  };
  /**
   * Cloud only: told who the thread is each time a note is sent (its session, project and role), so a command the
   * thread runs by hand, such as asking for a release, can say which thread is asking.
   */
  readonly rememberSession?: (session: RememberedSession) => void;
  /** A log's token totals so far, per model (show-work-tokens); left out, notes carry no totals. */
  readonly readUsage?: (target: UsageTarget) => UsageReading | undefined;
}

/**
 * The log's token totals for the hooks that end a turn, a helper or a session, numbers only; nothing when the log
 * can't be read. Only Claude Code's logs are read: Codex keeps its own, not counted yet.
 */
function usageFor(deps: ReporterDeps, tool: HookTable, payload: unknown): WorkUsage | undefined {
  if (tool !== CLAUDE_CODE || deps.readUsage === undefined) return undefined;
  const target = usageTarget(deps.hookName, payload);
  if (target === undefined) return undefined;
  try {
    const reading = deps.readUsage(target);
    if (reading === undefined) return undefined;
    return {
      part: target.part,
      models: reading.models,
      ...(reading.latest !== undefined ? { latest: reading.latest } : {}),
    };
  } catch {
    return undefined;
  }
}

/** The kind of work the session's branch names; nothing when it cannot be read. Never throws. */
function kindFrom(deps: ReporterDeps, payload: unknown): WorkKind | undefined {
  const cwd = typeof payload === "object" && payload !== null && "cwd" in payload ? payload.cwd : undefined;
  if (typeof cwd !== "string" || deps.readKind === undefined) return undefined;
  try {
    return deps.readKind(cwd);
  } catch {
    return undefined;
  }
}

/** The feature the session's branch names; nothing when it cannot be read. Never throws. */
function featureFrom(deps: ReporterDeps, payload: unknown): string | undefined {
  const cwd = typeof payload === "object" && payload !== null && "cwd" in payload ? payload.cwd : undefined;
  if (typeof cwd !== "string" || deps.readFeature === undefined) return undefined;
  try {
    return deps.readFeature(cwd);
  } catch {
    return undefined;
  }
}

/** The name of the session's branch; nothing when it cannot be read. Never throws. */
function branchFrom(deps: ReporterDeps, payload: unknown): string | undefined {
  const cwd = typeof payload === "object" && payload !== null && "cwd" in payload ? payload.cwd : undefined;
  if (typeof cwd !== "string" || deps.readBranch === undefined) return undefined;
  try {
    return deps.readBranch(cwd);
  } catch {
    return undefined;
  }
}

/** The reporter's own build number; nothing when it is not known. Never throws. */
function buildOf(deps: ReporterDeps): number | undefined {
  try {
    return deps.reporterBuild?.();
  } catch {
    return undefined;
  }
}

/** The rules version this computer last read; nothing when none was read. Never throws. */
function rulesReadOf(deps: ReporterDeps): number | undefined {
  try {
    return deps.rulesRead?.();
  } catch {
    return undefined;
  }
}

/** Claude Code names a session's transcript folder after the folder it opened in, with every other sign as "-". */
const folderKey = (folder: string) => folder.replace(/[^A-Za-z0-9]/g, "-");

/**
 * Whether the repository's own hooks are running in this session. Claude Code loads hooks once, from the folder
 * the session opened in, so moving into the repository later does not load them: the transcript's folder says
 * where it opened. Without a transcript path, the opening folder's settings decide.
 */
function repoHooksLoaded(payload: unknown, deps: ReporterDeps): boolean {
  const transcript =
    typeof payload === "object" && payload !== null && "transcript_path" in payload
      ? payload.transcript_path
      : undefined;
  if (typeof transcript === "string" && deps.repoFolder !== undefined) {
    return transcript.split("/").at(-2) === folderKey(deps.repoFolder);
  }
  return reportsItself(readOrUndefined(deps.readProjectSettings));
}

/**
 * Where a cloud session's notes go: `OFFICE_RELAY_URL` + "/notes", only in a cloud session and only over
 * https. Anything else means "no relay", and the note is not sent.
 */
export function relayTarget(env: NodeJS.ProcessEnv): string | undefined {
  if (env.CLAUDE_CODE_REMOTE !== "true" || env.OFFICE_RELAY_URL === undefined) return undefined;
  try {
    const url = new URL(env.OFFICE_RELAY_URL);
    if (url.protocol !== "https:") return undefined;
    url.pathname = `${url.pathname.replace(/\/$/, "")}/notes`;
    return url.toString();
  } catch {
    return undefined;
  }
}

/** Sharing your prompt's first words is opt-in: only an exact `OFFICE_SHARE_TOPIC=1` line switches it on. */
export function sharesTopic(officeEnv: string): boolean {
  return officeEnv.split(/\r?\n/).some((line) => line.trim() === "OFFICE_SHARE_TOPIC=1");
}

/** The office's port from `OFFICE_PORT`, else 4317; anything odd falls back to the default. */
export function portFrom(env: NodeJS.ProcessEnv): number {
  const port = Number(env.OFFICE_PORT ?? DEFAULT_PORT);
  return Number.isInteger(port) && port >= 1024 && port <= 65_535 ? port : DEFAULT_PORT;
}

/**
 * One hook call: read the payload, build the note, send it. Any problem means "send nothing":
 * the reporter must never print, throw or change what Claude Code does.
 */
export async function runReporter(deps: ReporterDeps): Promise<void> {
  const tool = deps.tool ?? CLAUDE_CODE;
  try {
    // Only Claude Code runs in Claude's cloud; any other tool reports to the office on this computer.
    if (tool === CLAUDE_CODE && deps.env.CLAUDE_CODE_REMOTE === "true") {
      const payload = JSON.parse(await deps.readStdin()) as unknown;
      if (deps.outside === true && repoHooksLoaded(payload, deps)) return;
      await reportFromTheCloud(deps, payload);
      return;
    }
    if (deps.cloudOnly === true) return;
    const officeEnv = deps.readOfficeEnv();
    const key = parseOfficeToken(officeEnv);
    if (key === undefined) return;

    const payload = JSON.parse(await deps.readStdin()) as unknown;
    const event = toEvent(
      deps.hookName,
      payload,
      {
        defaultAgent: tool.agent,
        rosterIds: new Set(parseRoster(deps.readRoster()).map((agent) => agent.id)),
        now: deps.now(),
        newId: deps.newId ?? randomUUID,
        projectFor: deps.projectFor,
        // Where it runs: said by the entry point, else read from Claude Code's environment; never guessed.
        runsIn: deps.runsIn ?? (tool === CLAUDE_CODE ? runsInFrom(deps.env) : undefined),
        shareTopic: sharesTopic(officeEnv),
        kind: tool === CLAUDE_CODE ? kindFrom(deps, payload) : undefined,
        feature: tool === CLAUDE_CODE ? featureFrom(deps, payload) : undefined,
        branch: tool === CLAUDE_CODE ? branchFrom(deps, payload) : undefined,
        pullRequest: tool === CLAUDE_CODE ? pullRequestOpened(deps.hookName, payload) : undefined,
        usage: usageFor(deps, tool, payload),
      },
      tool,
    );
    if (event === null) return;

    await deps.send(event, { port: portFrom(deps.env), token: key });
  } catch {
    // Deliberately silent (spec: "Never gets in the way").
  }
}

const SESSION_ID = /^[A-Za-z0-9_-]{1,100}$/;

/** The session's id when it is plain enough to name a file; nothing otherwise. */
function sessionIdOf(payload: unknown): string | undefined {
  const id =
    typeof payload === "object" && payload !== null && "session_id" in payload
      ? payload.session_id
      : undefined;
  return typeof id === "string" && SESSION_ID.test(id) ? id : undefined;
}

/** The notes that come before the first prompt is in the log, or are that prompt: they never look at the log. */
const BEFORE_THE_LOG = new Set(["SessionStart", "UserPromptSubmit"]);

/**
 * The session's first message from its log, once per session and never at the first prompt itself (the log may not
 * hold it yet, and the prompt already carries it). The look is used up once a message was read, whether or not it
 * names a role; a log that gave nothing is tried again on the next note.
 */
function firstMessageFrom(
  deps: ReporterDeps,
  payload: unknown,
  sessionId: string | undefined,
): string | undefined {
  const log = deps.sessionLog;
  if (log === undefined || sessionId === undefined || BEFORE_THE_LOG.has(deps.hookName)) return undefined;
  try {
    if (log.isRead(sessionId)) return undefined;
    const message = log.firstMessage(payload);
    if (message !== undefined) log.markRead(sessionId);
    return message;
  } catch {
    return undefined;
  }
}

/**
 * The thread's name from its log, for a note that carries no title of its own (show-real-thread-titles). It looks on
 * every note until a name is found, then only when a turn ends (a rename), and sends a name only when it is new.
 * Never at the session's first note or first prompt, when the log holds nothing yet.
 */
function logTitleFrom(
  deps: ReporterDeps,
  payload: unknown,
  sessionId: string | undefined,
): string | undefined {
  const log = deps.sessionLog;
  if (log?.title === undefined || sessionId === undefined || BEFORE_THE_LOG.has(deps.hookName))
    return undefined;
  if (typeof payload === "object" && payload !== null && "session_title" in payload) return undefined;
  try {
    const sent = log.titleSent?.(sessionId);
    if (sent !== undefined && deps.hookName !== "Stop") return undefined;
    const title = log.title(payload);
    if (title === undefined || title === sent) return undefined;
    log.markTitle?.(sessionId, title);
    return title;
  } catch {
    return undefined;
  }
}

/** Remembers that this session's role is settled; a failure to remember only means one more look later. */
function markRead(deps: ReporterDeps, sessionId: string): void {
  try {
    deps.sessionLog?.markRead(sessionId);
  } catch {
    // Nothing to do: the next note looks again.
  }
}

/** A cloud session has no office next to it: its notes go to the relay, as cloud work, never with a topic. */
async function reportFromTheCloud(deps: ReporterDeps, payload: unknown): Promise<void> {
  const target = relayTarget(deps.env);
  if (target === undefined || deps.sendToRelay === undefined) return;
  const sessionId = sessionIdOf(payload);
  // A note that is not the first prompt looks once at the log's first message, for the role an older reporter missed.
  const firstMessage = firstMessageFrom(deps, payload, sessionId);
  // A thread whose notes carry no title takes the name its log records (the wrapper's title line comes first).
  const logTitle =
    threadTitleOf(firstMessage) === undefined ? logTitleFrom(deps, payload, sessionId) : undefined;
  // Cloud work shows as the team at their own desks: a main session is Sam, as on your computers.
  const event = toEvent(deps.hookName, payload, {
    firstMessage,
    logTitle,
    defaultAgent: CLAUDE_CODE.agent,
    rosterIds: new Set(parseRoster(deps.readRoster()).map((agent) => agent.id)),
    now: deps.now(),
    newId: deps.newId ?? randomUUID,
    projectFor: deps.projectFor,
    runsIn: "cloud",
    shareTopic: false,
    kind: kindFrom(deps, payload),
    feature: featureFrom(deps, payload),
    branch: branchFrom(deps, payload),
    pullRequest: pullRequestOpened(deps.hookName, payload),
    usage: usageFor(deps, CLAUDE_CODE, payload),
  });
  if (event === null) return;
  // The role is said once: a note that names it, from the prompt or the log, ends the looking.
  if (event.role !== undefined && sessionId !== undefined) markRead(deps, sessionId);
  try {
    deps.rememberSession?.({
      sessionId: event.sessionId,
      project: event.project,
      ...(event.role === undefined ? {} : { role: event.role }),
    });
  } catch {
    // Never in the way: the note is sent whether or not the memory could be kept.
  }
  const build = buildOf(deps);
  const rules = rulesReadOf(deps);
  await deps.sendToRelay(
    {
      ...event,
      ...cloudOriginFrom(deps.env),
      ...(build !== undefined ? { reporterBuild: build } : {}),
      ...(rules !== undefined ? { rulesVersion: rules } : {}),
    },
    target,
  );
}
