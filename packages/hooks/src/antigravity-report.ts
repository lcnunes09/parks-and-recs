import { randomUUID } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseOfficeToken, parseRoster, type RunsIn } from "@parks-and-recs/core";
import { antigravityToEvent } from "./antigravity-mapping.ts";
import { DEFAULT_AGENT } from "./default-agent.ts";
import { projectNameFor } from "./project-name.ts";
import { portFrom, sharesTopic } from "./reporter.ts";
import { sendNote, type OfficeAddress, type SendOutcome } from "./send.ts";
import { readStdin } from "./stdin.ts";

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

    const event = antigravityToEvent(deps.hookName, payload, {
      defaultAgent: DEFAULT_AGENT,
      rosterIds: new Set(parseRoster(deps.readRoster()).map((agent) => agent.id)),
      now: deps.now(),
      newId: deps.newId ?? randomUUID,
      projectFor: deps.projectFor,
      runsIn: deps.runsIn,
      shareTopic: sharesTopic(officeEnv),
    });
    if (event === null) return;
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
  });
  process.exitCode = 0;
}
