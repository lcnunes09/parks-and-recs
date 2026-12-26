// Builds the single-file cloud reporter, puts it on your relay, and prints the setup line for a cloud environment
// (one-teammate-per-thread). Run on your own computer:  npm run office:publish-reporter
// It reads OFFICE_RELAY_URL and OFFICE_RELAY_COMPUTER_KEY from ~/.parks-and-recs/office.env. The key is only ever
// sent to your relay, and never printed.
//   --show-line  also print the cloud setup line (it is printed anyway when a paste is needed).
//   --json   print only {"hash": ..., "line": ...} (what parks-update reads); the setup line holds no key.
/* eslint-disable security/detect-non-literal-fs-filename -- paths are inside this repository and the owner's own office folder */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { publishSigned } from "../packages/hooks/src/publish-signed.ts";
import { runPublishRules } from "../packages/hooks/src/publish-rules-run.ts";
import { describePublish } from "../packages/hooks/src/publish-status.ts";
import { reasonLine } from "../packages/updater/src/reporter-reason.ts";
import { librariesMissingMessage, reporterNpmProblem } from "../packages/updater/src/library-check.ts";
import { FileCloudState } from "../packages/updater/src/cloud-adapters.ts";
import { missingShellCommandHintIn } from "../packages/updater/src/shell-hint.ts";

// Stops with one plain sentence. For the updater (--json) the sentence is marked and checked against an allow-list.
function stop(message) {
  console.error(process.argv.includes("--json") ? reasonLine(message) : message);
  process.exit(1);
}

// Say plainly when npm is too old (the libraries could not have been installed), before anything else runs.
const npmProblem = reporterNpmProblem(process.env);
if (npmProblem !== undefined) {
  stop(npmProblem);
}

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
  stop("office.env needs OFFICE_RELAY_URL (https) and OFFICE_RELAY_COMPUTER_KEY. See docs/cloud-crew.md.");
}

const file = join(root, "dist", "reporter", "parks-reporter.mjs");
let hash;
try {
  hash = execFileSync("node", [join(root, "scripts", "build-reporter-bundle.mjs"), file], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
} catch (error) {
  // The bundle script already prints a plain message when the libraries are missing; show that, not a stack trace.
  const said = String(error?.stderr ?? "").trim();
  stop(
    librariesMissingMessage(error) ??
      librariesMissingMessage(new Error(said)) ??
      (said || "The reporter could not be built."),
  );
}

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
  stop(error instanceof Error ? error.message : "The relay did not take the reporter.");
}

// The owner's signed rules go up in the same step, so projects read current rules after every update.
const rulesLine = await runPublishRules({
  officeEnv: env,
  keyFolder: officeHome,
  doFetch: fetch,
  now: () => new Date(),
});

const { line, n, keyCreated, unchanged } = published;
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ hash, line, build: n, keyCreated, unchanged }));
} else {
  // One plain line: the long setup line appears only when a paste is really needed, or with --show-line.
  const state = new FileCloudState(officeHome);
  const known = (await state.read()).line;
  const showLine = process.argv.includes("--show-line");
  const needsPaste = keyCreated || known !== line;
  console.log(describePublish({ line, knownLine: known, unchanged, keyCreated, n, showLine }));
  console.log(rulesLine);
  // Remember what you were shown, so the next run can say "nothing to do" instead of repeating the line.
  if (needsPaste) await state.write({ ...(await state.read()), line });
}
const hint = missingShellCommandHintIn(homedir());
if (hint !== undefined && !process.argv.includes("--json")) console.log(`\n${hint}`);
