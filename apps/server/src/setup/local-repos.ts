/**
 * Finds the GitHub repositories you already keep on this computer (read-pr-state-for-phases), so none has to be
 * typed. It looks one level down in the folders it is given and reads only each folder's `.git/config`, for the
 * `origin` address. It never opens a file of your work, and it keeps names only: nothing else from the config.
 */
import { originUrlFromGitConfig, parseRepoName } from "@parks-and-recs/core";
import { join } from "node:path";

/** The two things the scan needs from the computer, behind a small interface so tests use pretend folders. */
export interface LocalFolders {
  /** The names of the folders inside a folder (empty when it is missing or cannot be read). */
  subfolders(path: string): readonly string[];
  /** The text of a file, or undefined when it is missing. */
  readFile(path: string): string | undefined;
}

export interface FoundRepo {
  readonly repo: string;
  /** Where on this computer it was found (shown to you; never sent anywhere). */
  readonly folder: string;
}

export function scanLocalRepos(folders: LocalFolders, roots: readonly string[]): FoundRepo[] {
  const found: FoundRepo[] = [];
  for (const root of roots) {
    for (const name of folders.subfolders(root)) {
      const folder = join(root, name);
      const config = folders.readFile(join(folder, ".git", "config"));
      const url = config === undefined ? undefined : originUrlFromGitConfig(config);
      // Only a github.com owner/name counts: any other host is not ours to read.
      const repo = url === undefined || !/github\.com[:/]/.test(url) ? undefined : parseRepoName(url);
      if (repo !== undefined && !found.some((f) => f.repo.toLowerCase() === repo.toLowerCase()))
        found.push({ repo, folder });
    }
  }
  return found;
}
