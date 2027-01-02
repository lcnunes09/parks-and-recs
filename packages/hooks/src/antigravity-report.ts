import { randomUUID } from "node:crypto";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseOfficeToken, parseRoster, roleKeyOfTag, type RunsIn } from "@parks-and-recs/core";
import { antigravityToEvent, invokeSubagentTypeName } from "./antigravity-mapping.ts";
import { DEFAULT_AGENT } from "./default-agent.ts";
import { projectNameFor } from "./project-name.ts";
import { portFrom, sharesTopic } from "./reporter.ts";
import { sendNote, type OfficeAddress, type SendOutcome } from "./send.ts";
import { readStdin } from "./stdin.ts";

const HANDOFF_TTL_MS = 15_000;

interface HandoffEntry {
  readonly project: string;
  readonly role?: string;
  readonly title?: string;
  readonly at: number;
}

export interface ClaimedHandoff {
  readonly role?: string;
  readonly title?: string;
}

export interface SubagentHandoffStore {
  readonly record: (project: string, role: string | undefined, at: number, title?: string) => void;
  readonly claim: (project: string, at: number) => ClaimedHandoff | undefined;
}

/** Tiny FIFO store so a child subagent's SessionStart inherits the parent's invoke_subagent role tag and short Role title. */
export function fileHandoffStore(path: string): SubagentHandoffStore {
  const load = (nowMs: number): HandoffEntry[] => {
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file in owner's office folder
      const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
      if (!Array.isArray(raw)) return [];
      return raw.filter((entry: unknown): entry is HandoffEntry => {
        if (typeof entry !== "object" || entry === null) return false;
        const row = entry as Record<string, unknown>;
        return (
          typeof row.project === "string" &&
          (row.role === undefined || typeof row.role === "string") &&
          (row.title === undefined || typeof row.title === "string") &&
          (row.role !== undefined || row.title !== undefined) &&
          typeof row.at === "number" &&
          nowMs - row.at <= HANDOFF_TTL_MS
        );
      });
    } catch {
      return [];
    }
  };
  const save = (entries: HandoffEntry[]): void => {
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file in owner's office folder
      writeFileSync(path, JSON.stringify(entries), { mode: 0o600 });
    } catch {
      // Never block Antigravity on hand-off persistence errors.
    }
  };
  return {
    record(project, role, at, title) {
      const entries = load(at);
      entries.push({
        project,
        ...(role !== undefined ? { role } : {}),
        ...(title !== undefined ? { title } : {}),
        at,
      });
      save(entries);
    },
    claim(project, at) {
      const entries = load(at);
      const index = entries.findIndex((entry) => entry.project === project);
      if (index === -1) return undefined;
      const [found] = entries.splice(index, 1);
      save(entries);
      if (found === undefined) return undefined;
      return {
        ...(found.role !== undefined ? { role: found.role } : {}),
        ...(found.title !== undefined ? { title: found.title } : {}),
      };
    },
  };
}

export interface AntigravityReporterDeps {
  readonly hookName: string;
  readonly runsIn?: RunsIn;
  readonly readStdin: () => Promise<string>;
  readonly readOfficeEnv: () => string;
  readonly readRoster: () => string;
  readonly env: NodeJS.ProcessEnv;
  readonly now: () => Date;
  readonly newId?: () => string;
  readonly projectFor: (cwd: string) => string;
  readonly send: (note: object, address: OfficeAddress) => Promise<SendOutcome>;
  readonly writeStdout: (text: string) => void;
  readonly handoff?: SubagentHandoffStore;
}

/**
 * Runs one Antigravity hook call. Always emits `{}\n` on stdout and never throws, because Antigravity
 * parses hook stdout strictly as protojson and runs hooks synchronously.
 */
export async function runAntigravityReporter(deps: AntigravityReporterDeps): Promise<void> {
  try {
    const raw = await deps.readStdin();
    const payload = JSON.parse(raw) as unknown;
    // Fast path: skip disk reads and HTTP completely for mid-turn model invocations.
    if (
      deps.hookName === "PreInvocation" &&
      typeof payload === "object" &&
      payload !== null &&
      "invocationNum" in payload &&
      payload.invocationNum !== 0
    ) {
      return;
    }
    const officeEnv = deps.readOfficeEnv();
    const key = parseOfficeToken(officeEnv);
    if (key === undefined) return;

    const now = deps.now();
    let event = antigravityToEvent(deps.hookName, payload, {
      defaultAgent: DEFAULT_AGENT,
      rosterIds: new Set(parseRoster(deps.readRoster()).map((agent) => agent.id)),
      now,
      newId: deps.newId ?? randomUUID,
      projectFor: deps.projectFor,
      runsIn: deps.runsIn,
      shareTopic: sharesTopic(officeEnv),
    });
    if (event === null) return;
    if (event.type === "subagent_started" && event.helper !== undefined) {
      const roleKey = roleKeyOfTag(event.helper);
      if (roleKey !== undefined) {
        deps.handoff?.record(event.project, roleKey, now.getTime(), event.sessionName);
      }
    } else if (event.type === "tool_started" && event.tool === "invoke_subagent") {
      const roleKey = roleKeyOfTag(invokeSubagentTypeName(payload));
      if (roleKey !== undefined || event.sessionName !== undefined) {
        deps.handoff?.record(event.project, roleKey, now.getTime(), event.sessionName);
      }
    } else if (event.type === "session_started" && event.role === undefined) {
      const claimed = deps.handoff?.claim(event.project, now.getTime());
      if (claimed !== undefined) {
        event = {
          ...event,
          ...(claimed.role !== undefined ? { role: claimed.role } : {}),
          ...(event.sessionName === undefined && claimed.title !== undefined
            ? { sessionName: claimed.title }
            : {}),
        };
      }
    }
    await deps.send(event, { port: portFrom(deps.env), token: key });
  } catch {
    // Deliberately silent and fail-open: never block or confuse Antigravity.
  } finally {
    deps.writeStdout("{}\n");
  }
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- resolve argv[1] when run via ~/.parks-and-recs/current symlink
    return import.meta.url === pathToFileURL(realpathSync(entry)).href;
  } catch {
    return false;
  }
}

/*
 * Entry point Antigravity runs for each hook: `node antigravity-report.ts <HookName> parks-and-recs-reporter`.
 */
if (isMainModule()) {
  const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
  await runAntigravityReporter({
    hookName: process.argv[2] ?? "",
    runsIn: process.argv.includes("windows-app") ? "desktop" : "terminal",
    readStdin,
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- owner's own office folder
    readOfficeEnv: () => readFileSync(join(officeHome, "office.env"), "utf8"),
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed file inside this package
    readRoster: () => readFileSync(new URL("../../../team/roster.yaml", import.meta.url), "utf8"),
    env: process.env,
    now: () => new Date(),
    projectFor: projectNameFor,
    send: sendNote,
    writeStdout: (text) => {
      process.stdout.write(text);
    },
    handoff: fileHandoffStore(join(officeHome, ".ag-handoff.json")),
  });
  process.exitCode = 0;
}
