/**
 * The real outside world for the helper-file step of `parks-update` (shared-agent-library): the office's answer, the
 * generated folder and Claude Code's agents folder. Paths are the owner's own folders, never outside input.
 */
/* eslint-disable security/detect-non-literal-fs-filename -- paths are the owner's office folder and ~/.claude/agents */
import { lstatSync, mkdirSync, readdirSync, readlinkSync, symlinkSync, unlinkSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { readSetting } from "./cloud-adapters.ts";
import {
  decideLink,
  type HelperAnswer,
  type HelperFiles,
  type HelperLinks,
  type LinkState,
} from "./refresh-helpers.ts";

type Ask = (url: string, init?: RequestInit) => Promise<Response>;

const isFile = (value: unknown): value is { name: string; text: string } =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { name?: unknown }).name === "string" &&
  typeof (value as { text?: unknown }).text === "string";

/** Asks the running office for the helper files; undefined when it is not running or answers anything unexpected. */
export async function fetchHelperFiles(
  envText: string,
  ask: Ask = (url, init) => fetch(url, init),
): Promise<HelperAnswer | undefined> {
  const token = readSetting(envText, "OFFICE_TOKEN");
  const raw = readSetting(envText, "OFFICE_PORT") ?? process.env.OFFICE_PORT ?? "4317";
  const port = /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (token === undefined || !Number.isInteger(port)) return undefined;
  try {
    const answer = await ask(`http://127.0.0.1:${String(port)}/agent-helpers`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!answer.ok) return undefined;
    const body = (await answer.json()) as { files?: unknown; skipped?: unknown };
    if (!Array.isArray(body.files) || !body.files.every(isFile)) return undefined;
    return { files: body.files, skipped: typeof body.skipped === "number" ? body.skipped : 0 };
  } catch {
    return undefined;
  }
}

/** The generated helper folder (`~/.parks-and-recs/agents`). */
export class FolderFiles implements HelperFiles {
  private readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
  }

  async read(name: string): Promise<string | undefined> {
    return readFile(join(this.dir, name), "utf8").catch(() => undefined);
  }

  async write(name: string, text: string): Promise<void> {
    mkdirSync(this.dir, { recursive: true });
    await writeFile(join(this.dir, name), text, "utf8");
  }
}

/** Claude Code's agents folder: the office's links move to the generated files; the owner's own files stay. */
export class ClaudeAgentLinks implements HelperLinks {
  private readonly claudeDir: string;
  private readonly generatedDir: string;
  private readonly teamDir: string;

  constructor(claudeDir: string, generatedDir: string, teamDir: string) {
    this.claudeDir = claudeDir;
    this.generatedDir = generatedDir;
    this.teamDir = teamDir;
  }

  point(name: string): Promise<void> {
    const there = join(this.claudeDir, name);
    const generated = join(this.generatedDir, name);
    const action = decideLink(this.stateOf(there), generated, this.teamDir, this.connected());
    if (action === "replace") unlinkSync(there);
    if (action === "replace" || action === "create") {
      mkdirSync(this.claudeDir, { recursive: true });
      symlinkSync(generated, there);
    }
    return Promise.resolve();
  }

  private stateOf(path: string): LinkState | undefined {
    try {
      const stat = lstatSync(path);
      return stat.isSymbolicLink() ? { target: readlinkSync(path) } : { target: undefined, isFile: true };
    } catch {
      return undefined;
    }
  }

  /** The owner is connected when any entry already points into the office (its team folder or the generated one). */
  private connected(): boolean {
    try {
      return readdirSync(this.claudeDir).some((entry) => {
        const target = this.stateOf(join(this.claudeDir, entry))?.target;
        return (
          target !== undefined &&
          (target.startsWith(`${this.teamDir}/`) || target.startsWith(`${this.generatedDir}/`))
        );
      });
    } catch {
      return false;
    }
  }
}
