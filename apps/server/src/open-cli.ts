import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { loadConfig } from "./config.ts";
import { privateLink } from "./open-link.ts";

// `npm run office:open`: prints the private link. It only reads the key file; it never sends it anywhere.
try {
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's OFFICE_HOME
  const link = privateLink(loadConfig(process.env, homedir()), (path) => readFileSync(path, "utf8"));
  console.log("Open this link in your browser. It holds your office's key, so do not share it:");
  console.log(link);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
