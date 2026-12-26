import { z } from "zod";
import { isStatedProjectName } from "../state/project-label.ts";
import { ROLE_KEYS } from "../work/thread-role.ts";
import { MAX_REPORTED_AGENT_VERSION, REPORTED_AGENT_NAME } from "../agents/reported-agent.ts";
import {
  EVENT_SOURCES,
  EVENT_TYPES,
  PERMISSION_MODES,
  RUNS_IN,
  WORK_KINDS,
  type PermissionMode,
  type RunsIn,
  type WorkKind,
} from "./event-types.ts";
import { looksLikeSecret } from "./secret-detector.ts";

/**
 * Every rule carries a fixed message. Messages describe the rule, never the input,
 * so a rejection is always safe to log or show (spec: "Validation errors are safe to display").
 */
export const RULES = {
  id: "must be 1-128 characters of letters, digits, dot, dash, underscore or colon",
  required: "is required",
  type: "must be one of the supported event types",
  source: "must be one of the supported sources",
  occurredAt: "must be a date and time with a time zone, such as 2026-12-04T10:00:00-07:00",
  labelLength: "must be at most 80 characters",
  labelPlainText: "must be a single line of plain text",
  labelSecret: "looks like a secret and was not accepted",
  object: "the event must be a JSON object",
} as const;

const MAX_ID_LENGTH = 128;
const MAX_LABEL_LENGTH = 80;
/** The topic is the first words of your prompt, so it is kept shorter than a label. */
const MAX_TOPIC_LENGTH = 60;
/** A branch name as the office keeps it: plain letters, numbers, dots, dashes and slashes (fix-thread-names-and-status). */
const BRANCH_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/;
/** True for a branch name the office accepts. */
export const isBranchName = (name: string): boolean => BRANCH_PATTERN.test(name) && !name.includes("..");

/** A feature's name: the topic of a branch, such as "show-questions-in-needs-you" (work-pipeline). */
const FEATURE_PATTERN = /^[a-z0-9-]{1,60}$/;
/** True for a feature name the office accepts. */
export const isFeatureName = (name: string): boolean => FEATURE_PATTERN.test(name);
/** A model id such as "claude-opus-5" or "claude-fable-5-2". */
const MODEL_PATTERN = /^[a-z0-9][a-z0-9.-]{0,63}$/;
/** True for a model id the office accepts, such as "claude-sonnet-5-5". */
export const isModelId = (model: string): boolean => MODEL_PATTERN.test(model);
/** A computer's name, such as "Home-PC" or "DESKTOP-7Q2": letters, numbers, spaces and dashes, 1-24 long. */
const DEVICE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]{0,23}$/;
/** …and it ends on a letter or number, so "Laptop " and "Laptop" are not two computers. */
const ENDS_PLAIN = /[A-Za-z0-9]$/;
/** True for a name the office accepts for one of your computers. */
export const isDeviceName = (name: string): boolean => DEVICE_PATTERN.test(name) && ENDS_PLAIN.test(name);
/** Claude Code's start code for a cloud session, such as "remote_projects": a code, never free text. */
const THREAD_ID_PATTERN = /^cse_[A-Za-z0-9]{10,40}$/;
const START_CODE_PATTERN = /^[a-z0-9_-]{1,32}$/;
/** True for a start code the office accepts, such as "remote_projects". */
export const isStartCode = (code: string): boolean => START_CODE_PATTERN.test(code);
/** True for the id of a Claude cloud thread, such as "cse_01AB…" (letters and digits only after the prefix). */
export const isThreadId = (id: string): boolean => THREAD_ID_PATTERN.test(id);
/** A GitHub pull request as "owner/repo#number" (show-me-opens-pr-or-thread): names and a whole number, nothing else. */
const PULL_REQUEST_PATTERN =
  /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/(?!\.{1,2}#)[A-Za-z0-9_.-]{1,100}#[1-9][0-9]{0,6}$/;
/** True for a pull request reference the office accepts, such as "lcnunes09/parks-and-recs#246". */
export const isPullRequestRef = (ref: string): boolean => PULL_REQUEST_PATTERN.test(ref);
const MAX_INSTALL_ID_LENGTH = 64;
const ID_PATTERN = /^[A-Za-z0-9._:-]+$/;
// Control characters (including line breaks) are not allowed in a one-line label.
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

const id = z
  .string({ error: RULES.id })
  .min(1, { error: RULES.id })
  .max(MAX_ID_LENGTH, { error: RULES.id })
  .regex(ID_PATTERN, { error: RULES.id });

/** One line of plain text, at most `max` characters, that does not look like a secret. */
const plainLine = (max: number) =>
  z
    .string({ error: RULES.labelPlainText })
    .max(max, { error: RULES.labelLength })
    .refine((text) => !CONTROL_CHARACTERS.test(text), { error: RULES.labelPlainText })
    .refine((text) => !looksLikeSecret(text), { error: RULES.labelSecret });

const label = plainLine(MAX_LABEL_LENGTH);

/**
 * A thread's title is its own words, so a long one is shortened to fit a label ("Builder: Fix the long…") rather than
 * dropped (which would show the thread as untitled). The shortened text goes through the same checks as any label.
 */
const shortenedLabel = z.preprocess(
  (value) =>
    typeof value === "string" && value.length > MAX_LABEL_LENGTH
      ? `${value.slice(0, MAX_LABEL_LENGTH - 1).trimEnd()}…`
      : value,
  label,
);

/** A token count: a whole number from 0 to a million million (far above any real session). */
const tokenCount = z.number().int().min(0).max(1e12);
/** The most models one log may name; more than this is not a real session. */
const MAX_USAGE_MODELS = 8;
/** One model's counts, as Claude Code writes them in its session log. Other keys are stripped. */
const modelUsage = z.object({
  input: tokenCount,
  cacheWrite: tokenCount,
  cacheRead: tokenCount,
  output: tokenCount,
});
/**
 * A log's token totals so far (show-work-tokens): numbers per model only. `part` names the log: "main" for the
 * session's own, or the helper's id. Anything else is dropped as a whole.
 */
const usage = z.object({
  part: id.max(64),
  /** The model that wrote the log's latest answer (model-follows-session). A bad name drops just this field. */
  latest: z.string().regex(MODEL_PATTERN).optional().catch(undefined),
  models: z.record(z.string().regex(MODEL_PATTERN), modelUsage).refine((models) => {
    const count = Object.keys(models).length;
    return count >= 1 && count <= MAX_USAGE_MODELS;
  }),
});

export type ModelUsage = z.infer<typeof modelUsage>;
export type WorkUsage = z.infer<typeof usage>;

/** A reporter build is a counter, not a date or a hash: far below this for the life of the project. */
const MAX_REPORTER_BUILD = 1_000_000;
/** A rules version is the guide version, a small counter. */
const MAX_RULES_VERSION = 100_000;

/**
 * The allow-list of fields. `z.object` strips any key not named here, so new or
 * sensitive fields (prompt, file contents, ...) can never pass through by accident.
 */
export const agentEventSchema = z.object(
  {
    eventId: id,
    agentId: id,
    sessionId: id,
    project: id,
    type: z.enum(EVENT_TYPES, { error: RULES.type }),
    occurredAt: z.iso.datetime({ offset: true, error: RULES.occurredAt }),
    source: z.enum(EVENT_SOURCES, { error: RULES.source }),
    tool: id.optional(),
    label: label.optional(),
    // Soft facts: a bad value is dropped (caught as undefined) instead of rejecting the whole note.
    permissionMode: z.enum(PERMISSION_MODES).optional().catch(undefined),
    helper: id.optional().catch(undefined),
    model: z.string().regex(MODEL_PATTERN).optional().catch(undefined),
    runsIn: z.enum(RUNS_IN).optional().catch(undefined),
    // The kind of work the branch name says, one word from a fixed list; anything else is dropped.
    workKind: z.enum(WORK_KINDS).optional().catch(undefined),
    // The feature: the topic after the kind in the branch name, letters, numbers and dashes only.
    feature: z.string().regex(FEATURE_PATTERN).optional().catch(undefined),
    // The whole branch name, only in a plain shape, so an untitled thread can be named by it.
    branch: z.string().refine(isBranchName).optional().catch(undefined),
    // Whether the session is the project's own chat rather than a work thread (fix-thread-names-and-status).
    sessionKind: z.literal("chat").optional().catch(undefined),
    sessionName: shortenedLabel.optional().catch(undefined),
    // Which cloud reporter produced the note: the small whole number of its signed note (automatic-updates).
    reporterBuild: z.number().int().min(0).max(MAX_REPORTER_BUILD).optional().catch(undefined),
    // The role the thread's first message named, one tag from the closed list of eight; anything else is dropped.
    role: z.enum(ROLE_KEYS).optional().catch(undefined),
    // The project name the thread stated on its Project line or title brackets: a plain name, never markup.
    projectName: z.string().refine(isStatedProjectName).optional().catch(undefined),
    // The library agent a thread says it followed, and the version: a plain name and a whole number (shared-agent-library).
    agentName: z.string().regex(REPORTED_AGENT_NAME).optional().catch(undefined),
    agentVersion: z.number().int().min(1).max(MAX_REPORTED_AGENT_VERSION).optional().catch(undefined),
    // The rules version the computer read with the `rules` command: a whole number, nothing else (projects-fetch-rules-themselves).
    rulesVersion: z.number().int().min(1).max(MAX_RULES_VERSION).optional().catch(undefined),
    topic: plainLine(MAX_TOPIC_LENGTH).optional().catch(undefined),
    // Which of your computers a shared note came from, and that office's random install id (one-office).
    device: z.string().refine(isDeviceName).optional().catch(undefined),
    installId: id.max(MAX_INSTALL_ID_LENGTH).optional().catch(undefined),
    // Where a cloud request came from: the name you gave the environment, and how the session was started.
    cloudEnv: z.string().refine(isDeviceName).optional().catch(undefined),
    startedFrom: z.string().regex(START_CODE_PATTERN).optional().catch(undefined),
    // Which Claude cloud thread the work is in, so the office can link to it: only the id, in exactly this shape.
    threadId: z.string().regex(THREAD_ID_PATTERN).optional().catch(undefined),
    // The pull request the session opened, only as owner/repo#number; the office builds the address itself.
    pullRequest: z.string().regex(PULL_REQUEST_PATTERN).optional().catch(undefined),
    // Token totals from the session's own log, at the end of a turn, a helper or a session (show-work-tokens).
    usage: usage.optional().catch(undefined),
  },
  { error: RULES.object },
);

type ParsedEvent = z.infer<typeof agentEventSchema>;

/** The facts that are dropped, not refused, when they are not in the expected shape. */
export const SOFT_FACTS = [
  "permissionMode",
  "helper",
  "model",
  "runsIn",
  "workKind",
  "feature",
  "branch",
  "sessionKind",
  "sessionName",
  "reporterBuild",
  "role",
  "projectName",
  "agentName",
  "agentVersion",
  "rulesVersion",
  "topic",
  "device",
  "installId",
  "cloudEnv",
  "startedFrom",
  "threadId",
  "pullRequest",
  "usage",
] as const;

/**
 * A validated note. Soft facts are left out when they were dropped (never present as `undefined`), which
 * `parseAgentEvent` makes true.
 */
export type AgentEvent = Omit<ParsedEvent, (typeof SOFT_FACTS)[number]> & {
  readonly permissionMode?: PermissionMode;
  readonly helper?: string;
  /** The model the session started on, such as "claude-opus-5". */
  readonly model?: string;
  readonly runsIn?: RunsIn;
  /** The kind of work the session's branch names, such as "fix". */
  readonly workKind?: WorkKind;
  /** The topic of the session's branch, such as "show-questions-in-needs-you": the feature it works on. */
  readonly feature?: string;
  /** The name of the session's branch, such as "claude/project-thread-0p5qwz" (fix-thread-names-and-status). */
  readonly branch?: string;
  /** "chat" when the session is the project's own chat, not a work thread (fix-thread-names-and-status). */
  readonly sessionKind?: "chat";
  /** Which cloud reporter made the note (the number of its signed note); only cloud notes carry it. */
  readonly reporterBuild?: number;
  /** The name you gave the session, if any. */
  readonly sessionName?: string;
  /** The role the thread's first message named ("Role: Builder" as "builder"), from the closed list of eight. */
  readonly role?: string;
  /** The project name the thread stated ("Project: Next game"), a plain name; names the project of a thread with none. */
  readonly projectName?: string;
  /** The library agent the thread says it followed (its `Agent:` line), a plain name; a claim, never verified. */
  readonly agentName?: string;
  /** The version of that agent the thread says it followed. */
  readonly agentVersion?: number;
  /** The rules version the thread's computer last read (a whole number); a claim from the computer, never checked. */
  readonly rulesVersion?: number;
  /** The first words of your prompt; only when you switched the topic setting on. */
  readonly topic?: string;
  /** Which of your computers the note came from, such as "Home-PC"; only on notes shared through the relay. */
  readonly device?: string;
  /** The sending office's random install id, so two computers cannot share one name. */
  readonly installId?: string;
  /** The name you gave a cloud environment in OFFICE_ENVIRONMENT, such as "Default". */
  readonly cloudEnv?: string;
  /** Claude Code's start code for a cloud session, such as "remote_projects". */
  readonly startedFrom?: string;
  /** The id of the Claude cloud thread the session runs in, such as "cse_01AB…"; only for cloud sessions. */
  readonly threadId?: string;
  /** The pull request the session opened, such as "lcnunes09/parks-and-recs#246" (show-me-opens-pr-or-thread). */
  readonly pullRequest?: string;
  /** The log's token totals so far, per model: numbers only (show-work-tokens). */
  readonly usage?: WorkUsage;
};
