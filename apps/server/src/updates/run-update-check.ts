import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/* eslint-disable security/detect-non-literal-fs-filename -- the owner's own office folder, from config */
/*
 * Starts the updater's check as its own program (automatic-updates). The running office lives in a release folder,
 * so it finds the project folder from the path `parks-update` saved in the office folder, and runs the updater from
 * there, the same way `npm run office:update` does. Started with an argument list and no shell; its output is
 * dropped (it can name an account) and it can never throw into the office.
 */
export function runUpdateCheck(officeHome: string): () => Promise<void> {
  return async () => {
    try {
      const saved: unknown = JSON.parse(await readFile(join(officeHome, "clone-path.json"), "utf8"));
      const path = typeof saved === "object" && saved !== null && "path" in saved ? saved.path : undefined;
      if (typeof path !== "string" || path === "") return;
      await new Promise<void>((done) => {
        const child = execFile(
          process.execPath,
          [join(path, "packages", "updater", "src", "cli.ts"), "check"],
          { cwd: path, timeout: 30 * 60_000, env: process.env },
          () => {
            done();
          },
        );
        child.stdin?.end();
      });
    } catch {
      // No saved folder yet (the first parks-update saves it), or the check could not start: nothing to do.
    }
  };
}
