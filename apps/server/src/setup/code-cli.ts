import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config.ts";
import { realSetupSystem } from "./real-system.ts";
import { changeKeys, makeOfficeCode } from "./make-office-code.ts";
import { settingOf } from "./office-env-file.ts";

// `npm run office:code`: makes the office code when this office has none. `-- new` replaces it (the old code stops at
// once); `-- change-keys` locks every other computer out until each joins again with the new code. It never prints
// the code: see it in the Control tower, where it hides again by itself.
const repoDir = fileURLToPath(new URL("../../../../", import.meta.url)).replace(/\/$/, "");
const config = loadConfig(process.env, homedir());
const system = realSetupSystem(repoDir, config.home);
const mode = process.argv[2];

if (mode !== undefined && mode !== "new" && mode !== "change-keys") {
  console.error("Usage: npm run office:code [-- new | -- change-keys]");
  process.exitCode = 2;
} else {
  const has = settingOf(system.readFile(`${config.home}/office.env`) ?? "", "OFFICE_CODE") !== undefined;
  if (mode === undefined && has) {
    console.log(
      "This office already has an office code. See it in the Control tower, or make a new one: npm run office:code -- new",
    );
  } else {
    const outcome = mode === "change-keys" ? await changeKeys(system) : await makeOfficeCode(system);
    if (outcome.ok) {
      console.log(
        "Done. The office code is in the Control tower (Office code card). Restart the office: npm run office:restart",
      );
    } else {
      console.error(`Not done: ${outcome.why}.`);
      process.exitCode = 1;
    }
  }
}
