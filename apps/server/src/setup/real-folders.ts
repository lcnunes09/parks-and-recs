import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { LocalFolders } from "./local-repos.ts";

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are the folders you keep projects in (or the one you named) plus a fixed `.git/config`. */

/** The real computer's folders for the scan: folder names, and the text of a file. Read-only. */
export const realFolders: LocalFolders = {
  subfolders: (path) => {
    try {
      return readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
        .map((entry) => entry.name);
    } catch {
      return [];
    }
  },
  readFile: (path) => {
    if (!existsSync(path)) return undefined;
    try {
      return readFileSync(path, "utf8");
    } catch {
      return undefined;
    }
  },
};
