// Builds the single-file cloud reporter, puts it on your relay, and prints the setup line for a cloud environment
// (one-teammate-per-thread). Run on your own computer:  npm run office:publish-reporter
// It reads OFFICE_RELAY_URL and OFFICE_RELAY_COMPUTER_KEY from ~/.parks-and-recs/office.env. The key is only ever
// sent to your relay, and never printed.
//   --json   print only {"hash": ..., "line": ...} (what parks-update reads); the setup line holds no key.
/* eslint-disable security/detect-non-literal-fs-filename -- paths are inside this repository and the owner's own office folder */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cloudSetupLine } from "../packages/hooks/src/cloud-setup-line.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const officeHome = process.env.OFFICE_HOME ?? join(homedir(), ".parks-and-recs");
const env = readFileSync(join(officeHome, "office.env"), "utf8");
const setting = (name) =>
  env
    .split(/\r?\n/)
    .map((line) => /^([A-Z_]+)=(.*)$/.exec(line.trim()))
    .filter((match) => match?.[1] === name)
    .at(-1)?.[2];

const url = setting("OFFICE_RELAY_URL");
const key = setting("OFFICE_RELAY_COMPUTER_KEY");
if (url === undefined || key === undefined || !url.startsWith("https://")) {
  console.error(
    "office.env needs OFFICE_RELAY_URL (https) and OFFICE_RELAY_COMPUTER_KEY. See docs/cloud-crew.md.",
  );
  process.exit(1);
}

const file = join(root, "dist", "reporter", "parks-reporter.mjs");
const hash = execFileSync("node", [join(root, "scripts", "build-reporter-bundle.mjs"), file], {
  encoding: "utf8",
}).trim();

const body = readFileSync(file, "utf8");
const answer = await fetch(`${url.replace(/\/$/, "")}/reporter/${hash}`, {
  method: "PUT",
  headers: { authorization: `Bearer ${key}` },
  body,
});
if (answer.status !== 201) {
  console.error(`The relay did not take the file (it answered ${String(answer.status)}).`);
  process.exit(1);
}

const line = cloudSetupLine(url, hash);
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ hash, line }));
} else {
  console.log(`Put the reporter on your relay (checksum ${hash}).\n`);
  console.log(
    "Setup line for a cloud environment (replaces the older cloud-hooks line; changing it is your call):\n",
  );
  console.log(`  ${line}`);
}
