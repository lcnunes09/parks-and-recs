import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { GUIDE_VERSION } from "@parks-and-recs/core";
import { dirname, join, resolve } from "node:path";
import { TRUST_FILE } from "./cloud-install.ts";
import { parseTrust } from "./reporter-refresh.ts";
import type { RepoReading, RulesAnswer, RulesPorts } from "./rules-command.ts";

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are inside the cloud computer's own ~/.claude/parks-and-recs folder or the folder the session opened in. */

/** A read must never hold a session up: one request, this long, no retry. */
export const RULES_TIMEOUT_MS = 3_000;
const HIGHEST_FILE = "rules-read.json";
/** The guide version of the rules last read: the one number the reporter adds to its notes. */
const VERSION_FILE = "rules-version.json";
const MAX_BODY_CHARS = 20_000;
const MAX_INSTRUCTIONS_BYTES = 200_000;

export interface RealRulesOptions {
  /** The installed reporter's folder (`~/.claude/parks-and-recs`). */
  readonly folder: string;
  /** The folder the session opened in. */
  readonly cwd: string;
  readonly doFetch: typeof fetch;
}

function repositoryAbove(start: string): string | undefined {
  let here = resolve(start);
  for (;;) {
    if (existsSync(join(here, ".git"))) return here;
    const up = dirname(here);
    if (up === here) return undefined;
    here = up;
  }
}

/** The rules version this computer last read, or nothing (never read, or the file is not a plain whole number). */
export function readRulesVersion(folder: string): number | undefined {
  try {
    const { version } = JSON.parse(readFileSync(join(folder, VERSION_FILE), "utf8")) as { version?: unknown };
    return typeof version === "number" && Number.isInteger(version) && version >= 1 ? version : undefined;
  } catch {
    return undefined;
  }
}

export function realRulesPorts({ folder, cwd, doFetch }: RealRulesOptions): RulesPorts {
  const highestFile = join(folder, HIGHEST_FILE);
  return {
    minimumGuide: GUIDE_VERSION,
    readTrust: () => {
      try {
        return parseTrust(readFileSync(join(folder, TRUST_FILE), "utf8"));
      } catch {
        return undefined;
      }
    },
    readHighest: () => {
      try {
        const { n } = JSON.parse(readFileSync(highestFile, "utf8")) as { n?: unknown };
        return typeof n === "number" && Number.isInteger(n) && n >= 0 ? n : 0;
      } catch {
        return 0;
      }
    },
    writeHighest: (n) => {
      writeFileSync(`${highestFile}.tmp`, JSON.stringify({ n }));
      renameSync(`${highestFile}.tmp`, highestFile);
    },
    fetchRules: async (url): Promise<RulesAnswer> => {
      try {
        // A redirect could send the cloud network's key to another host: refuse it, and refuse an answer from elsewhere.
        const response = await doFetch(url, {
          signal: AbortSignal.timeout(RULES_TIMEOUT_MS),
          redirect: "error",
        });
        if (response.url !== "" && response.url !== url) return { status: 0 };
        if (!response.ok) return { status: response.status };
        const text = (await response.text()).slice(0, MAX_BODY_CHARS);
        try {
          return { status: response.status, body: JSON.parse(text) as unknown };
        } catch {
          return { status: response.status, body: undefined };
        }
      } catch {
        return { status: 0 };
      }
    },
    readRepo: (): RepoReading => {
      const repo = repositoryAbove(cwd);
      if (repo === undefined) return { inRepo: false };
      const file = join(repo, "CLAUDE.md");
      try {
        if (!existsSync(file) || statSync(file).size > MAX_INSTRUCTIONS_BYTES) return { inRepo: true };
        return { inRepo: true, text: readFileSync(file, "utf8") };
      } catch {
        return { inRepo: true };
      }
    },
    localTime: (iso) => {
      const at = new Date(iso);
      return Number.isNaN(at.getTime()) ? "an unknown time" : at.toLocaleString();
    },
    // The version is remembered here; every later note from this computer carries it (the reporter adds it, nothing else).
    reportRead: (version) => {
      const file = join(folder, VERSION_FILE);
      writeFileSync(`${file}.tmp`, JSON.stringify({ version }));
      renameSync(`${file}.tmp`, file);
      return Promise.resolve();
    },
  };
}
