import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { isBranchName, isFeatureName, WORK_KINDS, type WorkKind } from "@parks-and-recs/core";

/**
 * The kind of work a session's branch names (one-teammate-per-thread): the one word before the first slash, only
 * when it is on the fixed list. Nothing else about the branch ever leaves the session.
 */
export function kindOfBranch(branch: string | undefined): WorkKind | undefined {
  if (branch === undefined) return undefined;
  const word = branch.split("/", 2)[0];
  return branch.includes("/") ? WORK_KINDS.find((kind) => kind === word) : undefined;
}

/**
 * The feature a branch is about (work-pipeline): the topic after the kind, kept only when the branch starts with a
 * known kind and the topic is letters, numbers and dashes (at most 60). Nothing else about the branch leaves.
 */
export function featureOfBranch(branch: string | undefined): string | undefined {
  if (kindOfBranch(branch) === undefined || branch === undefined) return undefined;
  const topic = branch.slice(branch.indexOf("/") + 1);
  return isFeatureName(topic) ? topic : undefined;
}

/** What `kindFor` needs from the computer, passed in so tests run without git (Dependency Inversion). */
export interface BranchReader {
  /** The branch a repository folder is on, or undefined when it is not a repository (or on no branch). */
  branchAt(folder: string): string | undefined;
  /** The repositories directly inside a folder. */
  reposInside(folder: string): readonly string[];
}

/**
 * The kind for a session working in `cwd`: its own branch, or, when the folder is not a repository (project
 * threads open one folder above), the branch of the single repository inside. Several repositories means we
 * cannot tell which one the session is about, so nothing is sent.
 */
export function kindFor(cwd: string, reader: BranchReader): WorkKind | undefined {
  return kindOfBranch(branchFor(cwd, reader));
}

/** The feature for a session working in `cwd`, found the same way as its kind. */
export function featureFor(cwd: string, reader: BranchReader): string | undefined {
  return featureOfBranch(branchFor(cwd, reader));
}

/** The name of the branch a session works on, only when it has a plain shape; nothing else leaves the session. */
export function branchNameFor(cwd: string, reader: BranchReader): string | undefined {
  const branch = branchFor(cwd, reader);
  return branch !== undefined && isBranchName(branch) ? branch : undefined;
}

/** The branch of the folder a session works in, or of the one repository inside it. */
function branchFor(cwd: string, reader: BranchReader): string | undefined {
  const own = reader.branchAt(cwd);
  if (own !== undefined) return own;
  const inside = reader.reposInside(cwd);
  return inside.length === 1 ? reader.branchAt(inside[0] as string) : undefined;
}

/** A hook must never wait on git: a slow answer is no answer. */
const GIT_WAIT_MS = 150;

/** The real reader: `git symbolic-ref --short HEAD` (no shell, a short time limit) and a look at one folder's children. */
export const realBranchReader: BranchReader = {
  branchAt(folder) {
    try {
      const out = execFileSync("git", ["symbolic-ref", "--short", "HEAD"], {
        cwd: folder,
        timeout: GIT_WAIT_MS,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      });
      return out.trim() || undefined;
    } catch {
      return undefined;
    }
  },
  reposInside(folder) {
    try {
      /* eslint-disable security/detect-non-literal-fs-filename -- the session's own working folder */
      return readdirSync(folder, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && existsSync(join(folder, entry.name, ".git")))
        .map((entry) => join(folder, entry.name));
      /* eslint-enable security/detect-non-literal-fs-filename */
    } catch {
      return [];
    }
  },
};
