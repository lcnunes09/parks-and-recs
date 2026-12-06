import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config.ts";
import { realSetupSystem } from "./real-system.ts";
import { formatReport, runSetup, starterResults } from "./runner.ts";
import { SETUP_STEPS } from "./steps.ts";

// `npm run office:setup`: sets up, or finishes setting up, the office on this computer. Safe to run again.
const repoDir = fileURLToPath(new URL("../../../../", import.meta.url)).replace(/\/$/, "");
const config = loadConfig(process.env, homedir());
const askSkipped = process.argv.includes("--ask-skipped");

if (process.argv.includes("--help")) {
  console.log(
    "Usage: npm run office:setup [-- --ask-skipped]\n  --ask-skipped  ask again for keys you skipped before",
  );
} else {
  const system = realSetupSystem(repoDir, config.home);
  console.log(
    `Setting up the Parks & Recs office on this computer. Each step checks first and changes only what is missing.\n`,
  );
  const outcome = await runSetup(SETUP_STEPS, { system, askSkipped, settingsChanged: false });
  // The starter script (scripts/setup.sh) did git, the project, Node and the libraries before handing over.
  const starter = starterResults(process.env.PARKS_SETUP_STARTER);
  console.log(`\n${formatReport({ ...outcome, results: [...starter, ...outcome.results] }, config.port)}`);
  process.exitCode = outcome.failed === undefined ? 0 : 1;
}
