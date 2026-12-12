/**
 * Finds the project to update from on this computer: the setting in office.env, else the copy's own `origin`, else
 * the original project (update-repo.ts decides the order). Every place that reads releases uses this, so a fork
 * never updates from the original by accident.
 */
import { execFileSync } from "node:child_process";
import { officeHome } from "./system-adapters.ts";
import { resolveUpdateRepo } from "./update-repo.ts";
import { readUpdateSetting } from "./update-source-setting.ts";

export function updateRepoFor(codeRoot: string): string {
  let originUrl: string | undefined;
  try {
    originUrl = execFileSync("git", ["remote", "get-url", "origin"], { cwd: codeRoot, encoding: "utf8" });
  } catch {
    originUrl = undefined; // not a git copy, such as a downloaded zip
  }
  const setting = readUpdateSetting(officeHome());
  return resolveUpdateRepo({
    ...(setting === undefined ? {} : { setting }),
    ...(originUrl === undefined ? {} : { originUrl }),
  });
}
