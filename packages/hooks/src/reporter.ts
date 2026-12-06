import { randomUUID } from "node:crypto";
import { parseOfficeToken, parseRoster } from "@parks-and-recs/core";
import { DEFAULT_AGENT } from "./default-agent.ts";
import type { OfficeAddress, SendOutcome } from "./send.ts";
import { cloudOriginFrom } from "./cloud-origin.ts";
import { runsInFrom } from "./runs-in.ts";
import { reportsItself } from "./settings.ts";
import { toEvent } from "./to-event.ts";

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
  readonly readStdin: () => Promise<string>;
  readonly readOfficeEnv: () => string;
  readonly readRoster: () => string;
  readonly env: NodeJS.ProcessEnv;
  readonly now: () => Date;
  readonly newId?: () => string;
  readonly projectFor: (cwd: string) => string;
  readonly send: (note: object, address: OfficeAddress) => Promise<SendOutcome>;
  /** Cloud sessions post to the Cloud crew relay instead of an office on this machine. */
  readonly sendToRelay?: (note: object, url: string) => Promise<SendOutcome>;
  /**
   * Run from the hooks committed in a repository (`.claude/settings.json`). Those also run on your own computer,
   * where your own reporter already sends each note, so they act only in a cloud session.
   */
  readonly cloudOnly?: boolean;
  /**
   * Run from the hooks set up in the folder above the repository (`OUTSIDE_TAG`). They stay quiet when the
   * session's own folder already reports, read through `readProjectSettings`.
   */
  readonly outside?: boolean;
  readonly readProjectSettings?: () => string;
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

/** A cloud main session is its own Cloud crew member, named from the end of its session id. */
const cloudAgentFor = (sessionId: unknown): string =>
  `cloud:${typeof sessionId === "string" ? sessionId.replace(/[^A-Za-z0-9]/g, "").slice(-8) : "session"}`;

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
  try {
    if (deps.env.CLAUDE_CODE_REMOTE === "true") {
      if (deps.outside === true && reportsItself(readOrUndefined(deps.readProjectSettings))) return;
      await reportFromTheCloud(deps);
      return;
    }
    if (deps.cloudOnly === true) return;
    const officeEnv = deps.readOfficeEnv();
    const key = parseOfficeToken(officeEnv);
    if (key === undefined) return;

    const event = toEvent(deps.hookName, JSON.parse(await deps.readStdin()) as unknown, {
      defaultAgent: DEFAULT_AGENT,
      rosterIds: new Set(parseRoster(deps.readRoster()).map((agent) => agent.id)),
      now: deps.now(),
      newId: deps.newId ?? randomUUID,
      projectFor: deps.projectFor,
      runsIn: runsInFrom(deps.env),
      shareTopic: sharesTopic(officeEnv),
    });
    if (event === null) return;

    await deps.send(event, { port: portFrom(deps.env), token: key });
  } catch {
    // Deliberately silent (spec: "Never gets in the way").
  }
}

/** A cloud session has no office next to it: its notes go to the relay, as cloud work, never with a topic. */
async function reportFromTheCloud(deps: ReporterDeps): Promise<void> {
  const target = relayTarget(deps.env);
  if (target === undefined || deps.sendToRelay === undefined) return;
  const payload = JSON.parse(await deps.readStdin()) as unknown;
  const sessionId =
    typeof payload === "object" && payload !== null
      ? (payload as Record<string, unknown>).session_id
      : undefined;
  const event = toEvent(deps.hookName, payload, {
    defaultAgent: cloudAgentFor(sessionId),
    rosterIds: new Set(parseRoster(deps.readRoster()).map((agent) => agent.id)),
    now: deps.now(),
    newId: deps.newId ?? randomUUID,
    projectFor: deps.projectFor,
    runsIn: "cloud",
    shareTopic: false,
  });
  if (event !== null) await deps.sendToRelay({ ...event, ...cloudOriginFrom(deps.env) }, target);
}
