import { randomUUID } from "node:crypto";
import { parseOfficeToken, parseRoster } from "@parks-and-recs/core";
import { DEFAULT_AGENT } from "./default-agent.ts";
import type { OfficeAddress, SendOutcome } from "./send.ts";
import { runsInFrom } from "./runs-in.ts";
import { toEvent } from "./to-event.ts";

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
}

/** Sharing your prompt's first words is opt-in: only an exact `OFFICE_SHARE_TOPIC=1` line switches it on. */
export function sharesTopic(officeEnv: string): boolean {
  return officeEnv.split(/\r?\n/).some((line) => line.trim() === "OFFICE_SHARE_TOPIC=1");
}

function portFrom(env: NodeJS.ProcessEnv): number {
  const port = Number(env.OFFICE_PORT ?? DEFAULT_PORT);
  return Number.isInteger(port) && port >= 1024 && port <= 65_535 ? port : DEFAULT_PORT;
}

/**
 * One hook call: read the payload, build the note, send it. Any problem means "send nothing":
 * the reporter must never print, throw or change what Claude Code does.
 */
export async function runReporter(deps: ReporterDeps): Promise<void> {
  try {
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
