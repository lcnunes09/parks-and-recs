import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { REPO_NAME } from "./github-port.ts";

/** The projects Rosa may release: what a reader needs to know, whether the names came from a file or a setting. */
export interface ReleaseList {
  all(): readonly string[];
  includes(repo: string): boolean;
}

interface Stored {
  readonly repo: string;
  /** The number of the main-line rule this office made for the project, so it can be undone. */
  readonly ruleId?: number;
}

/**
 * Projects the office added to Rosa's release list by itself (rosa-connect-new-repos). They live in the office's own
 * data folder, not in the owner's settings file, which holds secrets and needs a restart. The file is read at every
 * look, so a project added a moment ago counts at once and survives a restart. It holds names and a rule number only.
 */
export class AddedProjects implements ReleaseList {
  readonly #file: string | undefined;
  /** Used only when there is no file (tests, or an office with no data folder): the list then lives in memory. */
  #memory: Stored[] = [];

  constructor(file: string | undefined) {
    this.#file = file;
  }

  #read(): Stored[] {
    if (this.#file === undefined) return this.#memory;
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the office's own data file
    if (!existsSync(this.#file)) return [];
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- the office's own data file
      const parsed = JSON.parse(readFileSync(this.#file, "utf8")) as { projects?: unknown };
      if (!Array.isArray(parsed.projects)) return [];
      const rows: Stored[] = [];
      for (const row of parsed.projects as unknown[]) {
        if (typeof row !== "object" || row === null) continue;
        const { repo, ruleId } = row as { repo?: unknown; ruleId?: unknown };
        if (typeof repo !== "string" || !REPO_NAME.test(repo)) continue;
        rows.push({
          repo,
          ...(typeof ruleId === "number" && Number.isSafeInteger(ruleId) && ruleId > 0 ? { ruleId } : {}),
        });
      }
      return rows;
    } catch {
      return [];
    }
  }

  /** Written whole to a side file and moved into place, so a crash never leaves half a list. */
  #write(rows: readonly Stored[]): void {
    if (this.#file === undefined) {
      this.#memory = [...rows];
      return;
    }
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the office's own data folder
    mkdirSync(dirname(this.#file), { recursive: true });
    const side = `${this.#file}.tmp`;
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the office's own data file
    writeFileSync(side, JSON.stringify({ projects: rows }), "utf8");
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- the office's own data file
    renameSync(side, this.#file);
  }

  all(): readonly string[] {
    return this.#read().map((row) => row.repo);
  }

  includes(repo: string): boolean {
    return this.#read().some((row) => row.repo === repo);
  }

  /** Adds a plain owner/name once. Returns false for anything else. */
  add(repo: string): boolean {
    if (!REPO_NAME.test(repo)) return false;
    const rows = this.#read();
    if (!rows.some((row) => row.repo === repo)) this.#write([...rows, { repo }]);
    return true;
  }

  /** The number of the rule this office made for the project, if it made one. */
  ruleOf(repo: string): number | undefined {
    return this.#read().find((row) => row.repo === repo)?.ruleId;
  }

  /** Remembers (or forgets, with undefined) the rule made for a project already on the list. */
  setRule(repo: string, ruleId: number | undefined): void {
    this.#write(
      this.#read().map((row) =>
        row.repo === repo ? { repo, ...(ruleId === undefined ? {} : { ruleId }) } : row,
      ),
    );
  }
}

/** The settings line plus the added projects, read afresh at each look. */
export function releaseList(fromSettings: readonly string[], added: ReleaseList): ReleaseList {
  return {
    all: () => [...new Set([...fromSettings, ...added.all()])],
    includes: (repo) => fromSettings.includes(repo) || added.includes(repo),
  };
}
