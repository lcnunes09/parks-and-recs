import { createHash } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { TRUST_FILE } from "./cloud-install.ts";
import { placeLine } from "./place-line.ts";
import { parseTrust, type RefreshPorts } from "./reporter-refresh.ts";

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are inside the cloud computer's own ~/.claude/parks-and-recs folder, never outside input. */

/** A refresh must never hold a session up: it gets this long for each request, and no retry. */
export const REFRESH_TIMEOUT_MS = 3_000;

/** The real ports of the refresh, for the installed reporter in `folder` (`~/.claude/parks-and-recs`). */
export function realRefreshPorts(folder: string, home: string = homedir()): RefreshPorts {
  const installed = join(folder, "reporter.mjs");
  const trustFile = join(folder, TRUST_FILE);
  return {
    readTrust: () => parseTrust(readFileSync(trustFile, "utf8")),
    writeTrust: (trust) => {
      writeFileSync(`${trustFile}.tmp`, JSON.stringify(trust));
      renameSync(`${trustFile}.tmp`, trustFile);
    },
    fetchJson: async (url) => {
      const response = await fetch(url, { signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS) });
      if (!response.ok) throw new Error("not ok");
      return (await response.json()) as unknown;
    },
    fetchBytes: async (url, maxBytes) => {
      const response = await fetch(url, { signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS) });
      if (!response.ok) throw new Error("not ok");
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > maxBytes) throw new Error("too big");
      return bytes;
    },
    sha256: (bytes) => createHash("sha256").update(bytes).digest("hex"),
    replaceReporter: (bytes) => {
      // Write beside, then rename: a session starting at the same moment sees the old file or the new, never half.
      writeFileSync(`${installed}.tmp`, bytes);
      renameSync(`${installed}.tmp`, installed);
    },
    placeRules: () => {
      placeLine(home);
    },
  };
}
