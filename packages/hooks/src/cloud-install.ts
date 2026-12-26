import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { placeLine, type PlaceOutcome } from "./place-line.ts";
import { parseTrust, type Trust } from "./reporter-refresh.ts";
import { OUTSIDE_TAG, quoted, reporterSettings } from "./settings.ts";

/*
 * What the single-file cloud reporter does when a cloud environment's setup line runs `node reporter.mjs install`
 * (one-teammate-per-thread, "One cloud setup covers every repository"): puts a copy of itself where Claude Code's
 * hooks can run it, makes the team's helpers available, and sets the hooks in the cloud computer's user settings,
 * which every project on it reads. Nothing here needs `npm ci`, a repository or the network.
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are inside the cloud computer's own home folder, never outside input. */

/** The team's helper definitions, carried inside the bundle: file name → text. */
export interface TeamAssets {
  readonly agents: Readonly<Record<string, string>>;
}

export interface CloudInstall {
  /** The cloud computer's home folder. */
  readonly home: string;
  /** The bundle file that is running now; it is copied to a fixed place the hooks can point at. */
  readonly bundlePath: string;
  readonly assets: TeamAssets;
  /** Who this reporter trusts for refreshes (from the stable setup line); left out for the older pinned line. */
  readonly trust?: Trust;
}

/** What the stable setup line hands the installer in its environment; undefined when any part is not plain. */
export function trustFromEnv(env: Readonly<Record<string, string | undefined>>): Trust | undefined {
  return parseTrust(
    JSON.stringify({
      publicKey: env.PARKS_TRUST_KEY,
      relay: env.PARKS_TRUST_RELAY,
      n: Number(env.PARKS_TRUST_BUILD ?? Number.NaN),
    }),
  );
}

/** Where the installed reporter remembers who it trusts. */
export const TRUST_FILE = "trust.json";

const HELPER_FILE = /^[a-z0-9][a-z0-9-]*\.md$/;

export function installInCloud({ home, bundlePath, assets, trust }: CloudInstall): {
  readonly agents: number;
  /** Whether the permanent rules line is now in the cloud computer's own instructions. */
  readonly line: PlaceOutcome;
} {
  const claude = join(home, ".claude");
  const folder = join(claude, "parks-and-recs");
  mkdirSync(folder, { recursive: true });
  const installed = join(folder, "reporter.mjs");
  copyFileSync(bundlePath, installed);
  if (trust !== undefined) writeFileSync(join(folder, TRUST_FILE), JSON.stringify(trust));

  // Helpers: only plain names, and never over a file the owner's environment already has.
  const agentsDir = join(claude, "agents");
  mkdirSync(agentsDir, { recursive: true });
  let agents = 0;
  for (const [name, text] of Object.entries(assets.agents)) {
    if (!HELPER_FILE.test(name)) continue;
    const target = join(agentsDir, name);
    if (!existsSync(target)) writeFileSync(target, text);
    agents += 1;
  }

  const settingsPath = join(claude, "settings.json");
  const existing = existsSync(settingsPath) ? readFileSync(settingsPath, "utf8") : undefined;
  writeFileSync(
    settingsPath,
    reporterSettings(existing, (hook) => `node ${quoted(installed)} ${hook} ${OUTSIDE_TAG}`),
  );
  return { agents, line: placeLine(home) };
}
