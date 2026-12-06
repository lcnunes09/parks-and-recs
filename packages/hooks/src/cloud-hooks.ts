import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { outsideSettings } from "./settings.ts";

/*
 * Run once by a cloud environment's setup script, from the repository folder:
 *   if [ -f packages/hooks/src/cloud-hooks.ts ]; then node packages/hooks/src/cloud-hooks.ts; fi
 * It sets the reporter up in the folder above the repository, where Claude project threads open, so those
 * threads join the Cloud crew too. It uses only Node's built-ins, so it works before `npm ci` has finished.
 */

const repoDir = fileURLToPath(new URL("../../../", import.meta.url)).replace(/\/$/, "");
const settingsPath = join(dirname(repoDir), ".claude", "settings.json");

// eslint-disable-next-line security/detect-non-literal-fs-filename -- the folder above this repository
const existing = existsSync(settingsPath) ? readFileSync(settingsPath, "utf8") : undefined;
// eslint-disable-next-line security/detect-non-literal-fs-filename -- the folder above this repository
mkdirSync(dirname(settingsPath), { recursive: true });
// eslint-disable-next-line security/detect-non-literal-fs-filename -- the folder above this repository
writeFileSync(settingsPath, outsideSettings(existing, repoDir));
console.log(`Parks & Recs: cloud sessions that open in ${dirname(repoDir)} now report to the Cloud crew.`);
