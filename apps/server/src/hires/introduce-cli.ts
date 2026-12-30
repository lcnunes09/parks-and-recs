import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
import { parseIntroduction, parseOfficeToken } from "@parks-and-recs/core";
import { loadConfig } from "../config.ts";

export type ParsedArgs =
  | { readonly kind: "json"; readonly path: string }
  | { readonly kind: "inline"; readonly payload: Record<string, unknown> };

export interface IntroduceDeps {
  readonly env: NodeJS.ProcessEnv;
  readonly homeDir: string;
  readonly readFile: (path: string) => string;
  readonly readStdin?: () => string;
  readonly fetch: typeof fetch;
  readonly stdout: (line: string) => void;
  readonly stderr: (line: string) => void;
}

const FLAG_MAP = new Map<string, string>([
  ["--id", "agentId"],
  ["--name", "name"],
  ["--title", "title"],
  ["--role", "role"],
  ["--runs-on", "runsOn"],
  ["--model", "model"],
  ["--project", "project"],
  ["--area", "area"],
  ["--schedule-words", "scheduleWords"],
]);

/** Parses CLI flags for introducing a proposed agent to the local office. */
export function parseArgs(args: readonly string[]): ParsedArgs {
  const entries = new Map<string, unknown>();
  const signOff: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const flag = args.at(i);
    const value = args.at(i + 1);
    if (flag === "--json") {
      if (value === undefined) throw new Error("Missing path after --json");
      return { kind: "json", path: value };
    }
    if (flag === "--sign-off") {
      if (value === undefined) throw new Error("Missing value after --sign-off");
      signOff.push(value);
      i += 1;
      continue;
    }
    const key = flag === undefined ? undefined : FLAG_MAP.get(flag);
    if (key === undefined) throw new Error(`Unknown flag: ${String(flag)}`);
    if (value === undefined) throw new Error(`Missing value after ${String(flag)}`);
    entries.set(key, value);
    i += 1;
  }
  if (signOff.length > 0) entries.set("signOff", signOff);
  return { kind: "inline", payload: Object.fromEntries(entries) };
}

function readTokenFromEnvFile(path: string, readFile: (p: string) => string): string {
  const stored = parseOfficeToken(readFile(path));
  if (stored === undefined) {
    throw new Error(`No valid OFFICE_TOKEN found in "${path}".`);
  }
  return stored;
}

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

/** Only loopback addresses may receive OFFICE_TOKEN over plain HTTP. */
function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOSTS.has(host.toLowerCase());
}

/**
 * Introduces a proposed agent directly to the local office (`POST http://127.0.0.1:<port>/hires`)
 * using only `OFFICE_TOKEN` from `office.env`. Never reads relay settings and never logs the token.
 */
export async function runIntroduce(args: readonly string[], deps: IntroduceDeps): Promise<number> {
  let raw: unknown;
  try {
    const parsedArgs = parseArgs(args);
    if (parsedArgs.kind === "json") {
      const text =
        parsedArgs.path === "-"
          ? (deps.readStdin?.() ?? readFileSync(0, "utf8"))
          : deps.readFile(parsedArgs.path);
      raw = JSON.parse(text);
    } else {
      raw = parsedArgs.payload;
    }
  } catch (error) {
    deps.stderr(error instanceof Error ? error.message : String(error));
    return 1;
  }

  const parsed = parseIntroduction(raw);
  if (!parsed.ok) {
    for (const err of parsed.errors) deps.stderr(err.reason);
    return 1;
  }

  let config;
  let officeKey: string;
  try {
    config = loadConfig(deps.env, deps.homeDir);
    officeKey = readTokenFromEnvFile(config.tokenPath, deps.readFile);
  } catch (error) {
    deps.stderr(error instanceof Error ? error.message : String(error));
    return 1;
  }

  const host = deps.env.OFFICE_HOST ?? "127.0.0.1";
  if (!isLoopbackHost(host)) {
    deps.stderr("OFFICE_HOST must be a loopback address (127.0.0.1, localhost, or ::1).");
    return 1;
  }
  const urlHost = host === "::1" ? "[::1]" : host;
  const url = `http://${urlHost}:${String(config.port)}/hires`;
  let response: Response;
  try {
    response = await deps.fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${officeKey}`,
      },
      body: JSON.stringify(parsed.introduction),
    });
  } catch {
    deps.stderr(`Could not reach the local office at ${url}. Is it running?`);
    return 1;
  }

  if (response.status === 202) {
    deps.stdout(
      `Introduced "${parsed.introduction.agentId}" to the office. Review and approve it in Needs you.`,
    );
    return 0;
  }

  if (response.status === 400) {
    const data = (await response.json().catch(() => ({}))) as { errors?: unknown };
    const reasons = Array.isArray(data.errors) ? data.errors.map(String) : ["the introduction is not valid"];
    for (const reason of reasons) deps.stderr(reason);
    return 1;
  }
  if (response.status === 409) {
    deps.stderr("This agent is already known (already hired, already let go, or part of the team file).");
    return 1;
  }
  if (response.status === 429) {
    deps.stderr("Too many waiting introductions (5 of 5). Review or decline one first.");
    return 1;
  }
  if (response.status === 401) {
    deps.stderr("The local office refused the key in office.env.");
    return 1;
  }
  deps.stderr(`The local office returned an unexpected status (${String(response.status)}).`);
  return 1;
}

const isEntry = process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntry) {
  runIntroduce(process.argv.slice(2), {
    env: process.env,
    homeDir: homedir(),
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- owner's OFFICE_HOME / explicit --json path
    readFile: (path) => readFileSync(path, "utf8"),
    fetch,
    stdout: (line) => {
      console.log(line);
    },
    stderr: (line) => {
      console.error(line);
    },
  }).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    },
  );
}
