import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { runPublishRules } from "./publish-rules-run.ts";

/*
 * `node packages/hooks/src/publish-rules-cli.ts` puts the owner's signed rules on the relay (the office runs it at start
 * and when the library address changes; `parks-update` runs it after the reporter). Prints one plain sentence and
 * always exits 0, so it never holds anything up.
 */

/* eslint-disable security/detect-non-literal-fs-filename -- the office folder is the owner's own, never network input */
const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
let officeEnv = "";
try {
  officeEnv = readFileSync(join(officeHome, "office.env"), "utf8");
} catch {
  // No settings file: the run says there are no relay settings.
}
console.log(
  await runPublishRules({ officeEnv, keyFolder: officeHome, doFetch: fetch, now: () => new Date() }),
);
