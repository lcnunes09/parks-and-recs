import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AgentEvent } from "@parks-and-recs/core";

/*
 * What the office learns about cloud reporters from the notes it reads (automatic-updates). A cloud note that names a
 * reporter build comes from a reporter set up with the stable line, so seeing one is also the proof the owner pasted
 * the line. The office keeps only the newest build number, when it was seen, and "yes, the stable setup was seen":
 * a few characters, written to `cloud-seen.json` for the updater to read. Never a note's words.
 */

/** Wraps `record` so each cloud note's build is remembered, without changing what `record` does or answers. */
export function tapCloudSeen<R>(
  record: (event: AgentEvent) => R,
  remember: (build: number, at: string) => void,
  now: () => Date,
): (event: AgentEvent) => R {
  let last: number | undefined;
  let lastAt = Number.NEGATIVE_INFINITY;
  return (event) => {
    const answer = record(event);
    const build = event.reporterBuild;
    if (build !== undefined && event.runsIn === "cloud") {
      const at = now();
      // Rewrite only when something changed, or now and then to keep "when it was seen" fresh.
      if (build !== last || at.getTime() - lastAt >= 10 * 60_000) {
        try {
          remember(build, at.toISOString());
          last = build;
          lastAt = at.getTime();
        } catch {
          // A file that cannot be written must never stop a note being recorded.
        }
      }
    }
    return answer;
  };
}

/* eslint-disable security/detect-non-literal-fs-filename -- the owner's own office folder, from config */
/** Writes `cloud-seen.json` in the office folder, beside, then renamed into place. */
export function cloudSeenWriter(officeHome: string): (build: number, at: string) => void {
  return (build, at) => {
    mkdirSync(officeHome, { recursive: true });
    const file = join(officeHome, "cloud-seen.json");
    writeFileSync(`${file}.tmp`, `${JSON.stringify({ latestBuild: build, at, stableConfirmed: true })}\n`);
    renameSync(`${file}.tmp`, file);
  };
}
