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
import { publishSigned } from "../packages/hooks/src/publish-signed.ts";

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

const relayUrl = url.replace(/\/$/, "");
// The relay calls, as plain functions: the only place the computer key leaves this computer, and only to your relay.
const relay = {
  put: async (path, body, computerKey) =>
    (
      await fetch(`${relayUrl}${path}`, {
        method: "PUT",
        headers: { authorization: `Bearer ${computerKey}` },
        body,
      })
    ).status,
  get: async (path) => {
    const answer = await fetch(`${relayUrl}${path}`).catch(() => undefined);
    return answer?.ok === true ? await answer.text() : undefined;
  },
};

let published;
try {
  published = await publishSigned({
    relayUrl,
    computerKey: key,
    hash,
    bundle: readFileSync(file, "utf8"),
    keyFolder: officeHome,
    relay,
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : "The relay did not take the reporter.");
  process.exit(1);
}

const { line, n, keyCreated } = published;
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ hash, line, build: n, keyCreated }));
} else {
  console.log(`Put the reporter on your relay (checksum ${hash}, signed note number ${String(n)}).\n`);
  if (keyCreated) {
    console.log(
      "A new signing key was made on this computer, so your setup line is a new one. The key stays here and is never sent.\n",
    );
  }
  console.log(
    "Setup line for a cloud environment. Paste it once; it does not change when the reporter does:\n",
  );
  console.log(`  ${line}`);
}
